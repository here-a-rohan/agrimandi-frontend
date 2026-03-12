import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';

export interface User {
  sub: string;
  name?: string;
  mobile?: string;
  email?: string;
  state?: string;
  district?: string;
  avatar?: string;
  login_type?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly TOKEN_KEY = 'agrimandi_token';
  private readonly USER_KEY = 'agrimandi_user';

  currentUser = signal<User | null>(this.getSavedUser());

  constructor(private http: HttpClient, private router: Router) {}

  // ── PKCE Helpers ────────────────────────────────────────────────────────────
  // See oauth-integration.md → Step 1: Generate PKCE Code Verifier and Challenge

  private generateCodeVerifier(length = 128): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  private async computeCodeChallenge(verifier: string): Promise<string> {
    // See oauth-integration.md → Step 1: SHA-256 hex-encoded (not base64url)
    const data = new TextEncoder().encode(verifier);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // ── Kisan Forum OAuth ───────────────────────────────────────────────────────
  // See oauth-integration.md → Step 2: Save State and Redirect to OAuth Server

  async initiateKisanLogin(): Promise<void> {
    const verifier = this.generateCodeVerifier();
    const challenge = await this.computeCodeChallenge(verifier);
    const state = crypto.randomUUID();

    // Store verifier and state for callback validation — sessionStorage so they
    // don't persist across browser sessions or tabs.
    sessionStorage.setItem('pkce_code_verifier', verifier);
    sessionStorage.setItem('oauth_state', state);

    // Backend builds the redirect URL so KISAN_OAUTH_UI_URL and KISAN_CLIENT_ID
    // are never embedded in the frontend bundle.
    this.http
      .get<{ url: string }>(`${environment.apiUrl}/auth/kisan/login`, {
        params: { code_challenge: challenge, state },
      })
      .subscribe({
        next: ({ url }) => {
          window.location.href = url;
        },
        error: () => {
          sessionStorage.removeItem('pkce_code_verifier');
          sessionStorage.removeItem('oauth_state');
        },
      });
  }

  // See oauth-integration.md → Step 3 & 4: Handle Callback + Token Exchange
  handleKisanCallback(code: string, authProgressId: string, codeVerifier: string, state: string | null) {
    // Token exchange is sent via POST body — keeps code_verifier out of server access logs.
    return this.http.post<AuthResponse>(`${environment.apiUrl}/auth/kisan/callback`, {
      code,
      auth_progress_id: authProgressId,
      code_verifier: codeVerifier,
      state,
    });
  }

  // ── Session ─────────────────────────────────────────────────────────────────

  setSession(token: string, user: User): void {
    localStorage.setItem(this.TOKEN_KEY, token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    this.currentUser.set(user);
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  isAuthenticated(): boolean {
    const token = this.getToken();
    if (!token) return false;
    try {
      // Decode JWT payload to check expiry without needing the secret.
      // The backend validates the signature on every protected API call.
      const payload = JSON.parse(
        atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))
      );
      return Math.floor(Date.now() / 1000) < payload.exp;
    } catch {
      return false;
    }
  }

  logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    sessionStorage.removeItem('pkce_code_verifier');
    sessionStorage.removeItem('oauth_state');
    this.currentUser.set(null);
    this.router.navigate(['/login']);
  }

  private getSavedUser(): User | null {
    const stored = localStorage.getItem(this.USER_KEY);
    return stored ? JSON.parse(stored) : null;
  }
}
