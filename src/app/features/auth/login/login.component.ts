import { Component } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class LoginComponent {
  isKisanLoading    = false;
  errorMessage      = '';
  showDetailsPrompt = false;

  constructor(
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
  ) {
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/home']);
    }
    this.showDetailsPrompt = this.route.snapshot.queryParamMap.get('reason') === 'details';
  }

  async loginWithKisanForum(): Promise<void> {
    this.isKisanLoading = true;
    this.errorMessage   = '';
    try {
      await this.authService.initiateKisanLogin();
    } catch {
      this.errorMessage   = 'Could not initiate login. Please try again.';
      this.isKisanLoading = false;
    }
  }
}
