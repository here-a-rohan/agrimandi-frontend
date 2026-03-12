import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { MandiService, MandiPrice } from '../../core/services/mandi.service';

const COMMODITY_EMOJIS: Record<string, string> = {
  wheat: '🌾', rice: '🍚', cotton: '🌿', soybean: '🫘',
  maize: '🌽', corn: '🌽', onion: '🧅', potato: '🥔',
  tomato: '🍅', chilli: '🌶️', turmeric: '🟡', mustard: '🌻',
  groundnut: '🥜', sugarcane: '🎋', banana: '🍌', mango: '🥭',
  apple: '🍎', orange: '🍊', garlic: '🧄', ginger: '🫚',
  carrot: '🥕', cabbage: '🥬', cauliflower: '🥦', peas: '🫛',
  lentil: '🫘', dal: '🫘', gram: '🫘', bajra: '🌾',
  jowar: '🌾', ragi: '🌾', barley: '🌾',
};

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss'],
})
export class LandingComponent implements OnInit, OnDestroy {
  allPrices: MandiPrice[] = [];           // full pool from backend (up to 18)
  displayedPrices: MandiPrice[] = [];     // current 6 shown on screen
  isLoading = true;
  selectedCard: MandiPrice | null = null;

  private rotateIndex = 0;
  private rotateTimer: ReturnType<typeof setInterval> | null = null;

  get isLoggedIn(): boolean {
    return this.authService.isAuthenticated();
  }

  get user() {
    return this.authService.currentUser();
  }

  constructor(
    private authService: AuthService,
    private mandiService: MandiService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.mandiService.getTopPrices().subscribe({
      next: prices => {
        this.allPrices = prices;
        this.isLoading = false;
        this._showNext();           // show first 6 immediately
        this._startRotation();      // then rotate every 5 seconds
      },
      error: () => { this.isLoading = false; },
    });
  }

  ngOnDestroy(): void {
    this._stopRotation();
  }

  private _showNext(): void {
    if (this.allPrices.length === 0) return;
    // Pick 6 starting from rotateIndex, wrapping around
    const pool = this.allPrices;
    const result: MandiPrice[] = [];
    for (let i = 0; i < 6; i++) {
      result.push(pool[(this.rotateIndex + i) % pool.length]);
    }
    this.displayedPrices = result;
    this.rotateIndex = (this.rotateIndex + 6) % pool.length;
  }

  private _startRotation(): void {
    if (this.allPrices.length <= 6) return;  // no point rotating if only 6 or fewer
    this.rotateTimer = setInterval(() => this._showNext(), 5000);
  }

  private _stopRotation(): void {
    if (this.rotateTimer) {
      clearInterval(this.rotateTimer);
      this.rotateTimer = null;
    }
  }

  getEmoji(name: string): string {
    const lower = name.toLowerCase();
    for (const [key, emoji] of Object.entries(COMMODITY_EMOJIS)) {
      if (lower.includes(key)) return emoji;
    }
    return '🌿';
  }

  formatPrice(p: number): string {
    return new Intl.NumberFormat('en-IN').format(Math.round(p));
  }

  onCardClick(price: MandiPrice): void {
    if (this.isLoggedIn) {
      this.selectedCard = price;
    } else {
      this.router.navigate(['/login'], { queryParams: { reason: 'details' } });
    }
  }

  closeModal(): void {
    this.selectedCard = null;
  }

  goToDashboard(): void {
    this.router.navigate(['/home']);
  }

  goToLogin(): void {
    this.router.navigate(['/login']);
  }

  logout(): void {
    this.authService.logout();
  }
}
