import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Linking } from 'react-native';

export const GITHUB_REPO = 'ashok135/gymMobileapp';
const LATEST_RELEASE_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
const DISMISSED_VERSION_KEY = 'lifetraker_dismissed_update_version';

export interface AppUpdateInfo {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseName: string;
  releaseNotes: string;
  downloadUrl: string;
  releaseUrl: string;
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  assets?: GitHubReleaseAsset[];
}

export function getCurrentAppVersion(): string {
  return Constants.expoConfig?.version || '1.0.0';
}

function normalizeSemver(raw: string): [number, number, number] {
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0];
  const parts = cleaned.split('.').map((n) => parseInt(n, 10) || 0);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

export function isNewerVersion(latest: string, current: string): boolean {
  const [lMaj, lMin, lPat] = normalizeSemver(latest);
  const [cMaj, cMin, cPat] = normalizeSemver(current);
  if (lMaj !== cMaj) return lMaj > cMaj;
  if (lMin !== cMin) return lMin > cMin;
  return lPat > cPat;
}

/**
 * Queries GitHub Releases for `ashok135/gymMobileapp` and returns update metadata
 * if a newer semver release (with an .apk asset or release page) is published.
 */
export async function checkForAppUpdate(): Promise<AppUpdateInfo | null> {
  const currentVersion = getCurrentAppVersion();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(LATEST_RELEASE_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'LifeTraker-Gym-Mobile',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;

    const data = (await res.json()) as GitHubReleaseResponse;
    const tag = (data.tag_name || '').trim();
    if (!tag) return null;

    const latestVersion = tag.replace(/^v/i, '');
    const apkAsset = data.assets?.find(
      (a) => a.name?.toLowerCase().endsWith('.apk') && a.browser_download_url
    );
    const releaseUrl =
      data.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`;
    const downloadUrl = apkAsset?.browser_download_url || releaseUrl;

    return {
      hasUpdate: isNewerVersion(latestVersion, currentVersion),
      currentVersion,
      latestVersion,
      releaseName: data.name || `v${latestVersion}`,
      releaseNotes: (data.body || '').trim(),
      downloadUrl,
      releaseUrl,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function wasVersionDismissed(version: string): Promise<boolean> {
  try {
    const saved = await AsyncStorage.getItem(DISMISSED_VERSION_KEY);
    return saved === version;
  } catch {
    return false;
  }
}

export async function dismissVersionPrompt(version: string): Promise<void> {
  try {
    await AsyncStorage.setItem(DISMISSED_VERSION_KEY, version);
  } catch {
    // Ignore storage errors
  }
}

export async function openAppUpdateUrl(url: string): Promise<void> {
  await Linking.openURL(url);
}
