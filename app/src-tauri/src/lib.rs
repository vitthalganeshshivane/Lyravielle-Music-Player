use base64::{engine::general_purpose, Engine as _};
use lofty::file::AudioFile;
use lofty::picture::MimeType;
use lofty::prelude::*;
use lofty::probe::Probe;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use tauri::Emitter;
#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct TrackInfo {
    pub id: String,
    pub path: String,
    pub file_name: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub duration: f64,
    pub bitrate: Option<u32>,
    pub year: Option<u32>,
    pub cover_data_url: Option<String>,
    pub lyrics_raw: Option<String>,
    pub lyrics_format: Option<String>, // "lrc" | "vtt" | "srt" | "plain"
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Playlist {
    pub id: String,
    pub name: String,
    pub track_ids: Vec<String>,
    pub created_at: u64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct PinItem {
    pub id: String,
    pub kind: String, // "track" | "playlist"
    pub target_id: String,
    pub label: String,
    pub sublabel: String,
    pub cover_data_url: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DeveloperProfile {
    pub full_name: String,
    pub role: String,
    pub github: String,
    pub linkedin: String,
    pub email: String,
}

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct PersistedAppData {
    pub default_music_dir: Option<String>,
    pub download_dir: Option<String>,
    pub theme: Option<String>,
    pub lyric_style: Option<String>,
    pub bg_theme: Option<String>,
    pub favorites: Vec<String>,
    pub pins: Vec<PinItem>,
    pub playlists: Vec<Playlist>,
    pub developer_profile: Option<DeveloperProfile>,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DataFolderInfo {
    pub data_dir: String,
    pub lyrics_dir: String,
    pub cached_lyrics_count: usize,
}

fn get_lyravielle_dir() -> PathBuf {
    let base = std::env::var("USERPROFILE")
        .or_else(|_| std::env::var("HOME"))
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("."));
    let dir = base.join(".lyravielle");
    let _ = fs::create_dir_all(&dir);
    let _ = fs::create_dir_all(dir.join("lyrics"));
    dir
}

fn sanitize_lrc_key(artist: &str, title: &str) -> String {
    let raw = format!("{artist} - {title}");
    raw.chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            _ => c,
        })
        .collect::<String>()
        .trim()
        .to_string()
}

fn find_cached_lyrics(artist: &str, title: &str) -> (Option<String>, Option<String>) {
    let key = sanitize_lrc_key(artist, title);
    if key.is_empty() {
        return (None, None);
    }
    let lrc_path = get_lyravielle_dir().join("lyrics").join(format!("{key}.lrc"));
    if lrc_path.exists() {
        if let Ok(content) = fs::read_to_string(&lrc_path) {
            if !content.trim().is_empty() {
                return (Some(content), Some("lrc".to_string()));
            }
        }
    }
    (None, None)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LrcLibResponse {
    synced_lyrics: Option<String>,
    plain_lyrics: Option<String>,
}

fn is_audio_file(path: &Path) -> bool {
    match path.extension().and_then(|e| e.to_str()).map(|s| s.to_lowercase()) {
        Some(ext) => matches!(ext.as_str(), "mp3" | "m4a" | "flac" | "wav" | "ogg" | "aac"),
        None => false,
    }
}

fn find_sibling_image(audio_path: &Path) -> Option<String> {
    let stem = audio_path.file_stem()?.to_string_lossy();
    let parent = audio_path.parent()?;
    for ext in ["png", "jpg", "jpeg", "webp"] {
        let candidate = parent.join(format!("{stem}.{ext}"));
        if candidate.exists() {
            if let Ok(bytes) = fs::read(&candidate) {
                let mime = match ext {
                    "png" => "image/png",
                    "webp" => "image/webp",
                    _ => "image/jpeg",
                };
                let b64 = general_purpose::STANDARD.encode(bytes);
                return Some(format!("data:{mime};base64,{b64}"));
            }
        }
    }
    None
}

fn find_sibling_lyrics(audio_path: &Path) -> (Option<String>, Option<String>) {
    let Some(stem) = audio_path.file_stem().map(|s| s.to_string_lossy()) else {
        return (None, None);
    };
    let Some(parent) = audio_path.parent() else {
        return (None, None);
    };

    let candidates = [
        (format!("{stem}.lrc"), "lrc"),
        (format!("{stem}.en-orig.vtt"), "vtt"),
        (format!("{stem}.en.vtt"), "vtt"),
        (format!("{stem}.vtt"), "vtt"),
        (format!("{stem}.srt"), "srt"),
        (format!("{stem}.txt"), "plain"),
    ];

    for (name, fmt) in candidates {
        let p = parent.join(name);
        if p.exists() {
            if let Ok(content) = fs::read_to_string(&p) {
                if !content.trim().is_empty() {
                    return (Some(content), Some(fmt.to_string()));
                }
            }
        }
    }
    (None, None)
}

fn clean_yt_title(raw_title: &str) -> (String, String) {
    // Parse "Artist - Song Title [Official Audio]" cleanly when artist tag is generic
    let cleaned = raw_title
        .replace("[Official Audio]", "")
        .replace("(Official Audio)", "")
        .replace("[Official Video]", "")
        .replace("(Official Video)", "")
        .replace("[Official Music Video]", "")
        .trim()
        .to_string();

    if let Some((artist, title)) = cleaned.split_once(" - ") {
        (artist.trim().to_string(), title.trim().to_string())
    } else {
        ("Unknown Artist".to_string(), cleaned)
    }
}

fn read_track(path: &Path) -> TrackInfo {
    let file_name = path
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "Unknown".to_string());
    let fallback_stem = path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "Unknown Track".to_string());

    let (parsed_artist, parsed_title) = clean_yt_title(&fallback_stem);

    let mut title = parsed_title;
    let mut artist = parsed_artist;
    let mut album = "Single".to_string();
    let mut duration = 0.0;
    let mut bitrate = None;
    let mut year = None;
    let mut cover_data_url = None;
    let (mut lyrics_raw, mut lyrics_format) = find_sibling_lyrics(path);

    if let Ok(tagged_file) = Probe::open(path).and_then(|p| p.read()) {
        let props = tagged_file.properties();
        duration = props.duration().as_secs_f64();
        bitrate = props.audio_bitrate();

        if let Some(tag) = tagged_file.primary_tag().or_else(|| tagged_file.first_tag()) {
            if let Some(t) = tag.title() {
                let ts = t.trim();
                if !ts.is_empty() {
                    let (_, clean_t) = clean_yt_title(ts);
                    title = if clean_t.is_empty() { ts.to_string() } else { clean_t };
                }
            }
            if let Some(a) = tag.artist() {
                let ars = a.trim();
                if !ars.is_empty() {
                    // Prefer parsed artist from "Artist - Title" if tag is compilation/album name
                    if artist == "Unknown Artist" {
                        artist = ars.to_string();
                    }
                }
            }
            if let Some(al) = tag.album() {
                let als = al.trim();
                if !als.is_empty() {
                    album = als.to_string();
                }
            }
            year = tag.year();

            if let Some(pic) = tag.pictures().first() {
                let mime = match pic.mime_type() {
                    Some(MimeType::Png) => "image/png",
                    Some(MimeType::Jpeg) => "image/jpeg",
                    Some(MimeType::Gif) => "image/gif",
                    Some(MimeType::Unknown(s)) => s.as_str(),
                    _ => "image/jpeg",
                };
                let b64 = general_purpose::STANDARD.encode(pic.data());
                cover_data_url = Some(format!("data:{mime};base64,{b64}"));
            }

            if lyrics_raw.is_none() {
                if let Some(item) = tag.get_string(&ItemKey::Lyrics) {
                    if !item.trim().is_empty() {
                        let fmt = if item.contains("[00:") { "lrc" } else { "plain" };
                        lyrics_raw = Some(item.to_string());
                        lyrics_format = Some(fmt.to_string());
                    }
                }
            }
        }
    }

    if cover_data_url.is_none() {
        cover_data_url = find_sibling_image(path);
    }

    // Fallback to central ~/.lyravielle/lyrics/ safe cache
    if lyrics_raw.is_none() {
        let (cached_raw, cached_fmt) = find_cached_lyrics(&artist, &title);
        if cached_raw.is_some() {
            lyrics_raw = cached_raw;
            lyrics_format = cached_fmt;
        }
    }

    TrackInfo {
        id: path.to_string_lossy().to_string(),
        path: path.to_string_lossy().to_string(),
        file_name,
        title,
        artist,
        album,
        duration,
        bitrate,
        year,
        cover_data_url,
        lyrics_raw,
        lyrics_format,
    }
}

fn collect_audio_files(dir: &Path, depth: usize, out: &mut Vec<PathBuf>) {
    if depth > 3 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_dir() {
            collect_audio_files(&p, depth + 1, out);
        } else if is_audio_file(&p) {
            out.push(p);
        }
    }
}

#[tauri::command]
fn load_app_data() -> PersistedAppData {
    let cfg_path = get_lyravielle_dir().join("config.json");
    if let Ok(raw) = fs::read_to_string(&cfg_path) {
        if let Ok(data) = serde_json::from_str::<PersistedAppData>(&raw) {
            return data;
        }
    }
    PersistedAppData::default()
}

#[tauri::command]
fn save_app_data(data: PersistedAppData) -> Result<(), String> {
    let cfg_path = get_lyravielle_dir().join("config.json");
    let json = serde_json::to_string_pretty(&data).map_err(|e| e.to_string())?;
    fs::write(cfg_path, json).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_data_folder_info() -> DataFolderInfo {
    let data_dir = get_lyravielle_dir();
    let lyrics_dir = data_dir.join("lyrics");
    let cached_lyrics_count = fs::read_dir(&lyrics_dir)
        .map(|entries| {
            entries
                .flatten()
                .filter(|e| e.path().extension().and_then(|x| x.to_str()) == Some("lrc"))
                .count()
        })
        .unwrap_or(0);

    DataFolderInfo {
        data_dir: data_dir.to_string_lossy().to_string(),
        lyrics_dir: lyrics_dir.to_string_lossy().to_string(),
        cached_lyrics_count,
    }
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    if !(url.starts_with("https://") || url.starts_with("http://") || url.starts_with("mailto:")) {
        return Err("Unsupported URL scheme".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        let mut cmd = Command::new("cmd");
        cmd.args(["/C", "start", "", &url]);
        cmd.creation_flags(0x08000000);
        cmd.spawn().map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open").arg(&url).spawn().map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open").arg(&url).spawn().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn open_data_folder() -> Result<(), String> {
    let dir = get_lyravielle_dir();
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn get_default_music_dir() -> String {
    let saved = load_app_data();
    if let Some(dir) = saved.default_music_dir {
        if Path::new(&dir).exists() {
            return dir;
        }
    }
    // Check workspace downloads folder first (for dev & immediate demo)
    if let Ok(cwd) = std::env::current_dir() {
        let candidates = [
            cwd.join("downloads"),
            cwd.parent().map(|p| p.join("downloads")).unwrap_or_default(),
            cwd.parent()
                .and_then(|p| p.parent())
                .map(|p| p.join("downloads"))
                .unwrap_or_default(),
        ];
        for c in candidates {
            if c.exists() && c.is_dir() {
                return c.to_string_lossy().to_string();
            }
        }
    }

    if let Ok(userprofile) = std::env::var("USERPROFILE") {
        let music = PathBuf::from(userprofile).join("Music");
        if music.exists() {
            return music.to_string_lossy().to_string();
        }
    }

    ".".to_string()
}

#[tauri::command]
fn scan_music_folder(folder_path: String) -> Result<Vec<TrackInfo>, String> {
    let dir = PathBuf::from(&folder_path);
    if !dir.exists() {
        return Err(format!("Folder does not exist: {folder_path}"));
    }
    let mut files = Vec::new();
    collect_audio_files(&dir, 0, &mut files);
    files.sort();
    let tracks = files.iter().map(|p| read_track(p)).collect();
    Ok(tracks)
}

#[tauri::command]
async fn fetch_lyrics_online(
    artist: String,
    title: String,
    track_path: Option<String>,
) -> Result<Option<(String, String)>, String> {
    let clean_title = title
        .split('[')
        .next()
        .unwrap_or(&title)
        .split('(')
        .next()
        .unwrap_or(&title)
        .trim()
        .to_string();

    let url = format!(
        "https://lrclib.net/api/get?artist_name={}&track_name={}",
        urlencoding::encode(&artist),
        urlencoding::encode(&clean_title)
    );

    let client = reqwest::Client::builder()
        .user_agent("Lyravielle/0.1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let resp = client.get(&url).send().await.map_err(|e| e.to_string())?;
    if resp.status().is_success() {
        if let Ok(data) = resp.json::<LrcLibResponse>().await {
            if let Some(synced) = data.synced_lyrics.filter(|s| !s.trim().is_empty()) {
                // Save to central ~/.lyravielle/lyrics/ safe folder
                let key = sanitize_lrc_key(&artist, &clean_title);
                if !key.is_empty() {
                    let safe_lrc = get_lyravielle_dir().join("lyrics").join(format!("{key}.lrc"));
                    let _ = fs::write(safe_lrc, &synced);
                }
                if let Some(ref tp) = track_path {
                    let p = PathBuf::from(tp);
                    if let (Some(parent), Some(stem)) = (p.parent(), p.file_stem()) {
                        let lrc_path = parent.join(format!("{}.lrc", stem.to_string_lossy()));
                        let _ = fs::write(lrc_path, &synced);
                    }
                }
                return Ok(Some((synced, "lrc".to_string())));
            }
            if let Some(plain) = data.plain_lyrics.filter(|s| !s.trim().is_empty()) {
                return Ok(Some((plain, "plain".to_string())));
            }
        }
    }

    Ok(None)
}

fn resolve_yt_dlp() -> (PathBuf, String) {
    let current_path = std::env::var("PATH").unwrap_or_default();
    let mut extra_dirs: Vec<PathBuf> = Vec::new();
    let mut yt_dlp_bin = PathBuf::from("yt-dlp");

    if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
        let winget_root = PathBuf::from(&local_app).join("Microsoft").join("WinGet");
        let links_dir = winget_root.join("Links");
        if links_dir.exists() {
            let candidate = links_dir.join("yt-dlp.exe");
            if candidate.exists() {
                yt_dlp_bin = candidate;
            }
            extra_dirs.push(links_dir);
        }

        let pkgs_dir = winget_root.join("Packages");
        if let Ok(entries) = fs::read_dir(&pkgs_dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                let name = p.file_name().and_then(|n| n.to_str()).unwrap_or("");
                if name.starts_with("yt-dlp.") || name.starts_with("DenoLand.") || name.starts_with("Gyan.FFmpeg") {
                    extra_dirs.push(p.clone());
                    // Check one level deeper for bin/ or versioned folders
                    if let Ok(sub) = fs::read_dir(&p) {
                        for s in sub.flatten() {
                            let sp = s.path();
                            if sp.is_dir() {
                                if sp.join("yt-dlp.exe").exists() {
                                    yt_dlp_bin = sp.join("yt-dlp.exe");
                                }
                                extra_dirs.push(sp.clone());
                                let bin_sub = sp.join("bin");
                                if bin_sub.is_dir() {
                                    extra_dirs.push(bin_sub);
                                }
                            }
                        }
                    }
                    if p.join("yt-dlp.exe").exists() {
                        yt_dlp_bin = p.join("yt-dlp.exe");
                    }
                }
            }
        }
    }

    let mut path_parts: Vec<String> = extra_dirs
        .into_iter()
        .map(|d| d.to_string_lossy().to_string())
        .collect();
    if !current_path.is_empty() {
        path_parts.push(current_path);
    }
    (yt_dlp_bin, path_parts.join(";"))
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgressEvent {
    pub stage: String,
    pub percent: f64,
    pub speed: String,
    pub eta: String,
    pub downloaded: String,
    pub total: String,
}

#[tauri::command]
async fn download_youtube_track(
    app: tauri::AppHandle,
    url: String,
    output_dir: String,
) -> Result<TrackInfo, String> {
    let out_dir = PathBuf::from(&output_dir);
    fs::create_dir_all(&out_dir).map_err(|e| e.to_string())?;

    let output_template = out_dir.join("%(title)s.%(ext)s");
    let out_tpl_str = output_template.to_string_lossy().to_string();
    let app_handle = app.clone();

    let result = tauri::async_runtime::spawn_blocking(move || {
        let (yt_dlp_bin, full_path) = resolve_yt_dlp();

        let _ = app_handle.emit(
            "yt-download-progress",
            DownloadProgressEvent {
                stage: "Fetching track info...".to_string(),
                percent: 4.0,
                speed: "—".to_string(),
                eta: "—".to_string(),
                downloaded: "—".to_string(),
                total: "—".to_string(),
            },
        );

        // First get the expected mp3 filepath
        let mut fname_cmd = Command::new(&yt_dlp_bin);
        fname_cmd
            .env("PATH", &full_path)
            .args([
                "--get-filename",
                "-x",
                "--audio-format",
                "mp3",
                "-o",
                &out_tpl_str,
                &url,
            ]);
        #[cfg(target_os = "windows")]
        fname_cmd.creation_flags(0x08000000);

        let filename_out = fname_cmd
            .output()
            .map_err(|e| format!("Failed to run yt-dlp ({}): {e}", yt_dlp_bin.display()))?;

        let expected_path = String::from_utf8_lossy(&filename_out.stdout)
            .lines()
            .next()
            .unwrap_or("")
            .trim()
            .to_string();

        let mut dl_cmd = Command::new(&yt_dlp_bin);
        dl_cmd
            .env("PATH", &full_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .args([
                "--newline",
                "--progress",
                "--progress-template",
                "download:LYRA_PROG|%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(progress._downloaded_bytes_str)s|%(progress._total_bytes_str)s",
                "-x",
                "--audio-format",
                "mp3",
                "--audio-quality",
                "0",
                "--embed-thumbnail",
                "--embed-metadata",
                "--write-subs",
                "--write-auto-subs",
                "--sub-langs",
                "en",
                "--sub-format",
                "vtt/srt/best",
                "--ignore-errors",
                "-o",
                &out_tpl_str,
                &url,
            ]);
        #[cfg(target_os = "windows")]
        dl_cmd.creation_flags(0x08000000);

        let mut child = dl_cmd
            .spawn()
            .map_err(|e| format!("Failed to execute yt-dlp: {e}"))?;

        if let Some(stdout) = child.stdout.take() {
            let reader = BufReader::new(stdout);
            for line in reader.lines().map_while(Result::ok) {
                if let Some(rest) = line.strip_prefix("LYRA_PROG|") {
                    let parts: Vec<&str> = rest.split('|').collect();
                    if parts.len() >= 5 {
                        let pct = parts[0].trim().trim_end_matches('%').parse::<f64>().unwrap_or(0.0);
                        let _ = app_handle.emit(
                            "yt-download-progress",
                            DownloadProgressEvent {
                                stage: "Downloading audio & cover...".to_string(),
                                percent: pct,
                                speed: parts[1].trim().to_string(),
                                eta: parts[2].trim().to_string(),
                                downloaded: parts[3].trim().to_string(),
                                total: parts[4].trim().to_string(),
                            },
                        );
                    }
                } else if line.contains("[ExtractAudio]") {
                    let _ = app_handle.emit(
                        "yt-download-progress",
                        DownloadProgressEvent {
                            stage: "Converting to MP3...".to_string(),
                            percent: 92.0,
                            speed: "ffmpeg".to_string(),
                            eta: "00:02".to_string(),
                            downloaded: "100%".to_string(),
                            total: "100%".to_string(),
                        },
                    );
                } else if line.contains("[EmbedThumbnail]") || line.contains("[Metadata]") {
                    let _ = app_handle.emit(
                        "yt-download-progress",
                        DownloadProgressEvent {
                            stage: "Embedding HD cover & metadata...".to_string(),
                            percent: 96.0,
                            speed: "ffmpeg".to_string(),
                            eta: "00:01".to_string(),
                            downloaded: "100%".to_string(),
                            total: "100%".to_string(),
                        },
                    );
                }
            }
        }

        let status = child
            .wait_with_output()
            .map_err(|e| format!("Failed waiting for yt-dlp: {e}"))?;

        let mp3_path = if !expected_path.is_empty() && Path::new(&expected_path).exists() {
            PathBuf::from(expected_path)
        } else {
            // Fallback: pick newest mp3 in out_dir
            fs::read_dir(&out_dir)
                .map_err(|e| e.to_string())?
                .flatten()
                .map(|e| e.path())
                .filter(|p| p.extension().and_then(|x| x.to_str()) == Some("mp3"))
                .max_by_key(|p| fs::metadata(p).and_then(|m| m.modified()).ok())
                .ok_or_else(|| {
                    let err = String::from_utf8_lossy(&status.stderr);
                    format!("yt-dlp error: {err}")
                })?
        };

        if !status.status.success() && !mp3_path.exists() {
            let err = String::from_utf8_lossy(&status.stderr);
            return Err(format!("yt-dlp error: {err}"));
        }

        Ok(read_track(&mp3_path))
    })
    .await
    .map_err(|e| e.to_string())??;

    // Try enriching with clean LRCLIB lyrics if no .lrc exists yet
    if result.lyrics_format.as_deref() != Some("lrc") {
        if let Ok(Some((lrc, fmt))) = fetch_lyrics_online(
            result.artist.clone(),
            result.title.clone(),
            Some(result.path.clone()),
        )
        .await
        {
            let mut enriched = result;
            enriched.lyrics_raw = Some(lrc);
            enriched.lyrics_format = Some(fmt);
            return Ok(enriched);
        }
    }

    Ok(result)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_app_data,
            save_app_data,
            get_data_folder_info,
            open_data_folder,
            open_external_url,
            get_default_music_dir,
            scan_music_folder,
            fetch_lyrics_online,
            download_youtube_track
        ])
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
