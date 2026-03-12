import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-callback',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './callback.component.html',
  styleUrls: ['./callback.component.scss'],
})
export class CallbackComponent implements OnInit {
  error: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    // See oauth-integration.md → Step 3: Handle the Callback
    const params = this.route.snapshot.queryParamMap;
    const errorParam = params.get('error');

    if (errorParam) {
      this.error = `Authentication was denied: ${errorParam}`;
      return;
    }

    const code = params.get('code');
    const authProgressId = params.get('auth_progress_id');
    const returnedState = params.get('state');

    if (!code || !authProgressId) {
      this.error = 'Missing authorization parameters from Kisan.';
      return;
    }

    // Validate state to prevent CSRF attacks
    const savedState = sessionStorage.getItem('oauth_state');
    if (returnedState !== savedState) {
      this.error = 'State mismatch — possible CSRF attack. Please try logging in again.';
      sessionStorage.removeItem('pkce_code_verifier');
      sessionStorage.removeItem('oauth_state');
      return;
    }

    const codeVerifier = sessionStorage.getItem('pkce_code_verifier');
    if (!codeVerifier) {
      this.error = 'Missing PKCE verifier. Please try logging in again.';
      return;
    }

    // Clean up temporary PKCE storage before the network call
    sessionStorage.removeItem('pkce_code_verifier');
    sessionStorage.removeItem('oauth_state');

    this.authService.handleKisanCallback(code, authProgressId, codeVerifier, returnedState).subscribe({
      next: ({ access_token, user }) => {
        this.authService.setSession(access_token, user);
        this.router.navigate(['/home']);
      },
      error: (err) => {
        // Backend returns { error: '...' } — also handle network/timeout errors
        this.error = err.error?.error || err.error?.detail
          || (err.status === 0 ? 'Could not reach the server. Please try again.' : null)
          || `Authentication failed. Please try again.`;
      },
    });
  }

  goToLogin(): void {
    this.router.navigate(['/login']);
  }
}
