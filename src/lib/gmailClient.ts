import { initializeApp, getApps } from 'firebase/app';
import {
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  inMemoryPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.addons.current.action.compose',
  'https://www.googleapis.com/auth/gmail.addons.current.message.action',
  'https://www.googleapis.com/auth/gmail.addons.current.message.metadata',
  'https://www.googleapis.com/auth/gmail.addons.current.message.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.insert',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/gmail.metadata',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
  'https://www.googleapis.com/auth/gmail.settings.sharing',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
];

export const GMAIL_SCOPES = WORKSPACE_SCOPES;

let buyerAuth: ReturnType<typeof getAuth> | null = null;
let ownerAuth: ReturnType<typeof getAuth> | null = null;

try {
  // Clean up any legacy default Firebase auth persistence so owner Gmail never auto-populates for buyers
  const defaultApp = getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);
  const defaultAuth = getAuth(defaultApp);
  signOut(defaultAuth).catch(() => {});

  // Isolated Buyer Firebase Auth instance (session-only, never shares owner session)
  const buyerApp =
    getApps().find((a) => a.name === 'crafis-buyer-auth') ||
    initializeApp(firebaseConfig, 'crafis-buyer-auth');
  buyerAuth = getAuth(buyerApp);
  setPersistence(buyerAuth, browserSessionPersistence).catch(() => {});

  // Isolated Owner Workspace Firebase Auth instance (strictly in-memory)
  const ownerApp =
    getApps().find((a) => a.name === 'crafis-owner-workspace') ||
    initializeApp(firebaseConfig, 'crafis-owner-workspace');
  ownerAuth = getAuth(ownerApp);
  setPersistence(ownerAuth, inMemoryPersistence).catch(() => {});
} catch {
  // Keep storefront operational even in browsers/WebViews where storage is restricted
}

// Lightweight Google/Gmail identity provider for buyers (email & profile only, always prompt account picker)
const buyerProvider = new GoogleAuthProvider();
buyerProvider.addScope('email');
buyerProvider.addScope('profile');
buyerProvider.setCustomParameters({ prompt: 'select_account' });

// Full Workspace provider for Owner Portal (Gmail & Google Sheets)
const provider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({ prompt: 'consent select_account' });

// Strict in-memory OAuth access token cache (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  snippet: string;
  labelIds: string[];
}

export async function signInBuyerWithGmail(): Promise<{
  user: User;
  idToken: string;
}> {
  if (!buyerAuth) {
    throw new Error('Google sign-in is unavailable in this browser privacy mode. Enter your Gmail address above instead.');
  }
  isSigningIn = true;
  try {
    const result = await signInWithPopup(buyerAuth, buyerProvider);
    const idToken = await result.user.getIdToken();
    return { user: result.user, idToken };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutBuyerGmail(): Promise<void> {
  if (!buyerAuth) return;
  await signOut(buyerAuth).catch(() => {});
}

export function onFirebaseBuyerAuthChange(callback: (user: User | null) => void) {
  if (!buyerAuth) return () => {};
  return onAuthStateChanged(buyerAuth, callback);
}

export function initGmailAuth(
  onConnected: (user: User, token: string) => void,
  onDisconnected: () => void,
) {
  if (!ownerAuth) {
    onDisconnected();
    return () => {};
  }
  return onAuthStateChanged(ownerAuth, (user) => {
    if (user && cachedAccessToken) {
      onConnected(user, cachedAccessToken);
    } else if (!isSigningIn) {
      if (!user) {
        cachedAccessToken = null;
      }
      onDisconnected();
    }
  });
}

export async function connectOwnerGmail(): Promise<{ user: User; accessToken: string }> {
  if (!ownerAuth) {
    throw new Error('Google Workspace sign-in is unavailable in this browser context.');
  }
  isSigningIn = true;
  try {
    const result = await signInWithPopup(ownerAuth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in succeeded but no Gmail access token was returned.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function disconnectOwnerGmail(): Promise<void> {
  cachedAccessToken = null;
  if (!ownerAuth) return;
  await signOut(ownerAuth).catch(() => {});
}

export function getGmailAccessToken(): string | null {
  return cachedAccessToken;
}

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function buildRawMimeMessage(to: string, subject: string, bodyText: string): string {
  const cleanTo = to.replace(/[\r\n]+/g, ' ').trim();
  const cleanSubject = subject.replace(/[\r\n]+/g, ' ').trim();
  const mime = [
    `To: ${cleanTo}`,
    `Subject: ${cleanSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    bodyText,
  ].join('\r\n');
  return encodeBase64Url(mime);
}

export async function fetchGmailInbox(maxResults = 12): Promise<GmailMessageSummary[]> {
  if (!cachedAccessToken) {
    throw new Error('Connect Owner Gmail first to load inbox messages.');
  }

  const listResp = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}`,
    {
      headers: { Authorization: `Bearer ${cachedAccessToken}` },
    },
  );
  if (!listResp.ok) {
    if (listResp.status === 401) {
      cachedAccessToken = null;
      throw new Error('Gmail session expired. Please reconnect with Google.');
    }
    throw new Error(`Unable to read Gmail messages (${listResp.status}).`);
  }

  const listJson = (await listResp.json()) as {
    messages?: Array<{ id: string; threadId: string }>;
  };
  const items = listJson.messages || [];
  if (items.length === 0) return [];

  const details = await Promise.all(
    items.slice(0, maxResults).map(async (item) => {
      const msgResp = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(item.id)}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`,
        {
          headers: { Authorization: `Bearer ${cachedAccessToken}` },
        },
      );
      if (!msgResp.ok) return null;
      const msgData = (await msgResp.json()) as {
        id: string;
        threadId: string;
        snippet?: string;
        labelIds?: string[];
        payload?: { headers?: Array<{ name: string; value: string }> };
      };
      const headers = msgData.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

      return {
        id: msgData.id,
        threadId: msgData.threadId,
        from: getHeader('From'),
        to: getHeader('To'),
        subject: getHeader('Subject') || '(No subject)',
        date: getHeader('Date'),
        snippet: msgData.snippet || '',
        labelIds: msgData.labelIds || [],
      } as GmailMessageSummary;
    }),
  );

  return details.filter((d): d is GmailMessageSummary => d !== null);
}

export async function sendGmailMessage(
  to: string,
  subject: string,
  bodyText: string,
): Promise<{ id: string; threadId: string }> {
  if (!cachedAccessToken) {
    throw new Error('Connect Owner Gmail first before sending emails.');
  }
  const raw = buildRawMimeMessage(to, subject, bodyText);
  const resp = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cachedAccessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Gmail send failed (${resp.status}): ${errText.slice(0, 140)}`);
  }
  return (await resp.json()) as { id: string; threadId: string };
}

export async function trashGmailMessage(messageId: string): Promise<void> {
  if (!cachedAccessToken) {
    throw new Error('Connect Owner Gmail first.');
  }
  const resp = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/trash`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${cachedAccessToken}` },
    },
  );
  if (!resp.ok) {
    throw new Error(`Unable to move email to trash (${resp.status}).`);
  }
}

export interface SpreadsheetFileSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SpreadsheetSheetInfo {
  title: string;
  sheetId: number;
}

export async function listOwnerSpreadsheets(): Promise<SpreadsheetFileSummary[]> {
  if (!cachedAccessToken) {
    throw new Error('Connect Google Workspace first to browse spreadsheets.');
  }
  const q = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
  const resp = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=15&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime,webViewLink)`,
    {
      headers: { Authorization: `Bearer ${cachedAccessToken}` },
    },
  );
  if (!resp.ok) {
    throw new Error(`Unable to list Google Sheets (${resp.status}).`);
  }
  const data = (await resp.json()) as { files?: SpreadsheetFileSummary[] };
  return data.files || [];
}

export async function fetchSpreadsheetTabs(
  spreadsheetId: string,
): Promise<{ title: string; sheets: SpreadsheetSheetInfo[] }> {
  if (!cachedAccessToken) {
    throw new Error('Connect Google Workspace first.');
  }
  const resp = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties(sheetId,title)`,
    {
      headers: { Authorization: `Bearer ${cachedAccessToken}` },
    },
  );
  if (!resp.ok) {
    throw new Error(`Unable to inspect spreadsheet tabs (${resp.status}).`);
  }
  const data = (await resp.json()) as {
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };
  return {
    title: data.properties?.title || 'Untitled Spreadsheet',
    sheets: (data.sheets || [])
      .map((s) => ({
        title: s.properties?.title || '',
        sheetId: s.properties?.sheetId ?? 0,
      }))
      .filter((s) => Boolean(s.title)),
  };
}

export async function readSheetPreview(
  spreadsheetId: string,
  sheetTitle: string,
): Promise<string[][]> {
  if (!cachedAccessToken) {
    throw new Error('Connect Google Workspace first.');
  }
  const escapedTab = `'${sheetTitle.replace(/'/g, "''")}'!A1:H25`;
  const resp = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(escapedTab)}`,
    {
      headers: { Authorization: `Bearer ${cachedAccessToken}` },
    },
  );
  if (!resp.ok) {
    throw new Error(`Unable to read sheet values (${resp.status}).`);
  }
  const data = (await resp.json()) as { values?: string[][] };
  return data.values || [];
}

export async function createCrafisLedgerSpreadsheet(
  title: string,
): Promise<{ spreadsheetId: string; spreadsheetUrl: string; sheets: SpreadsheetSheetInfo[] }> {
  if (!cachedAccessToken) {
    throw new Error('Connect Google Workspace first.');
  }
  const resp = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cachedAccessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
      sheets: [
        { properties: { title: 'Orders' } },
        { properties: { title: 'Catalog' } },
      ],
    }),
  });
  if (!resp.ok) {
    throw new Error(`Failed to create Google Sheet (${resp.status}).`);
  }
  const data = (await resp.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };
  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl: data.spreadsheetUrl,
    sheets: (data.sheets || []).map((s) => ({
      title: s.properties?.title || 'Orders',
      sheetId: s.properties?.sheetId ?? 0,
    })),
  };
}

export async function writeValuesToSheet(
  spreadsheetId: string,
  sheetTitle: string,
  rows: (string | number)[][],
): Promise<{ updatedRows: number }> {
  if (!cachedAccessToken) {
    throw new Error('Connect Google Workspace first.');
  }
  const range = `'${sheetTitle.replace(/'/g, "''")}'!A1`;
  const resp = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${cachedAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: rows }),
    },
  );
  if (!resp.ok) {
    throw new Error(`Failed to write rows to Google Sheet (${resp.status}).`);
  }
  const data = (await resp.json()) as { updatedRows?: number };
  return { updatedRows: data.updatedRows ?? rows.length };
}

