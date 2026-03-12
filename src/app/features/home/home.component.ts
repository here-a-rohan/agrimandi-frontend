import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import {
  MandiService,
  MandiPrice,
  CropInfo,
  AlertItem,
  TrendResponse,
  SyncStatus,
  UserPreference,
  MyRate,
  MyRatesResponse,
} from '../../core/services/mandi.service';

type Tab = 'dashboard' | 'prices' | 'trends' | 'alerts' | 'myproducts';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent implements OnInit {
  activeTab: Tab = 'dashboard';

  // ── Auth ──────────────────────────────────────────────────────────────────
  get user() { return this.authService.currentUser(); }
  get userInitials(): string {
    const name = this.user?.name || 'U';
    return name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  }

  // ── Filter options ─────────────────────────────────────────────────────────
  states: string[] = [];
  districts: string[] = [];
  crops: CropInfo[] = [];
  markets: string[] = [];
  cropEmojiMap: Record<string, string> = {};

  // ── Price filters ──────────────────────────────────────────────────────────
  selectedState = '';
  selectedDistrict = '';
  selectedCrop = '';
  searchQuery = '';

  prices: MandiPrice[] = [];
  totalPrices = 0;
  pricesPage = 0;
  readonly PAGE_SIZE = 50;
  isPricesLoading = false;

  // ── Sync ───────────────────────────────────────────────────────────────────
  syncStatus: SyncStatus | null = null;
  isSyncing = false;
  syncResult: string = '';
  syncState = '';

  readonly ALL_INDIA_STATES = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
    'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
    'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
    'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
    'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
    'Delhi', 'Jammu And Kashmir', 'Ladakh', 'Puducherry', 'Chandigarh',
  ];

  // ── Alerts ─────────────────────────────────────────────────────────────────
  alerts: AlertItem[] = [];
  isAlertsLoading = false;

  // ── My Products ────────────────────────────────────────────────────────────
  preferences: UserPreference[] = [];
  myRates: MyRatesResponse | null = null;
  isMyRatesLoading = false;
  newCommodity = '';
  addError = '';
  addSuccess = '';

  // ── Trends ─────────────────────────────────────────────────────────────────
  trendData: TrendResponse | null = null;
  selectedTrendCrop = '';
  selectedTrendMarket = '';
  trendMarkets: string[] = [];
  isTrendsLoading = false;

  // SVG chart dimensions
  readonly CHART_W = 560;
  readonly CHART_H = 180;
  readonly CHART_PAD = 40;

  constructor(
    private authService: AuthService,
    private mandiService: MandiService,
    private router: Router
  ) {}

  ngOnInit(): void {
    const user = this.user;
    if (user?.state) {
      this.selectedState = user.state;
      this.mandiService.getDistricts(user.state).subscribe(d => this.districts = d);
    }
    if (user?.district) {
      this.selectedDistrict = user.district;
    }
    this.loadFilterOptions();
    this.loadSyncStatus();
    this.loadPrices();
    this.loadAlerts();
    this.loadMyRates();
  }

  // ── Tab ────────────────────────────────────────────────────────────────────
  setTab(tab: Tab): void {
    this.activeTab = tab;
    if (tab === 'trends' && !this.trendData && this.crops.length) {
      this.selectedTrendCrop = this.crops[0]?.name || '';
      this.loadTrends();
    }
    if (tab === 'myproducts') {
      this.loadMyRates();
    }
  }

  // ── Load filter options ────────────────────────────────────────────────────
  loadFilterOptions(): void {
    this.mandiService.getStates().subscribe(s => this.states = s);
    this.mandiService.getCrops().subscribe(c => {
      this.crops = c;
      c.forEach(crop => this.cropEmojiMap[crop.name] = crop.emoji);
    });
  }

  onStateChange(): void {
    this.selectedDistrict = '';
    this.districts = [];
    this.markets = [];
    if (this.selectedState) {
      this.mandiService.getDistricts(this.selectedState).subscribe(d => this.districts = d);
    }
    this.pricesPage = 0;
    this.loadPrices();
  }

  onDistrictChange(): void {
    this.markets = [];
    if (this.selectedDistrict) {
      this.mandiService.getMarkets(this.selectedState, this.selectedDistrict)
        .subscribe(m => this.markets = m);
    }
    this.pricesPage = 0;
    this.loadPrices();
  }

  onCropChange(): void {
    this.pricesPage = 0;
    this.loadPrices();
  }

  onSearch(): void {
    this.pricesPage = 0;
    this.loadPrices();
  }

  resetFilters(): void {
    this.selectedState = '';
    this.selectedDistrict = '';
    this.selectedCrop = '';
    this.searchQuery = '';
    this.districts = [];
    this.markets = [];
    this.pricesPage = 0;
    this.loadPrices();
  }

  // ── Prices ─────────────────────────────────────────────────────────────────
  loadPrices(append = false): void {
    this.isPricesLoading = true;
    this.mandiService.getPrices({
      state:    this.selectedState || undefined,
      district: this.selectedDistrict || undefined,
      crop:     this.selectedCrop || undefined,
      search:   this.searchQuery || undefined,
      skip:     this.pricesPage * this.PAGE_SIZE,
      limit:    this.PAGE_SIZE,
    }).subscribe({
      next: res => {
        this.prices = append ? [...this.prices, ...res.data] : res.data;
        this.totalPrices = res.total;
        this.isPricesLoading = false;
      },
      error: () => { this.isPricesLoading = false; },
    });
  }

  loadMore(): void {
    this.pricesPage++;
    this.loadPrices(true);
  }

  get hasMore(): boolean {
    return this.prices.length < this.totalPrices;
  }

  // ── Sync ───────────────────────────────────────────────────────────────────
  loadSyncStatus(): void {
    this.mandiService.getSyncStatus().subscribe(s => this.syncStatus = s);
  }

  triggerSync(): void {
    this.isSyncing = true;
    this.syncResult = '';
    this.mandiService.triggerSync(this.syncState || undefined).subscribe({
      next: result => {
        this.isSyncing = false;
        if (result.status === 'success' || result.status === 'partial') {
          this.syncResult = `Prices updated successfully.`;
        } else {
          this.syncResult = `Update failed. Please try again.`;
        }
        this.loadSyncStatus();
        this.loadPrices();
        this.loadAlerts();
        this.loadFilterOptions();
      },
      error: err => {
        this.isSyncing = false;
        this.syncResult = 'Update failed. Please try again.';
      },
    });
  }

  // ── Alerts ─────────────────────────────────────────────────────────────────
  loadAlerts(): void {
    this.isAlertsLoading = true;
    this.mandiService.getAlerts().subscribe({
      next: a => { this.alerts = a; this.isAlertsLoading = false; },
      error: () => { this.isAlertsLoading = false; },
    });
  }

  getAlertIcon(type: string): string {
    return type === 'high' ? '🔴' : '🟡';
  }

  // ── Trends ─────────────────────────────────────────────────────────────────
  loadTrends(): void {
    if (!this.selectedTrendCrop) return;
    this.isTrendsLoading = true;
    this.trendData = null;
    this.mandiService.getTrends(this.selectedTrendCrop, this.selectedTrendMarket || undefined)
      .subscribe({
        next: data => { this.trendData = data; this.isTrendsLoading = false; },
        error: () => { this.isTrendsLoading = false; },
      });
  }

  onTrendCropChange(): void {
    this.selectedTrendMarket = '';
    // load markets for this crop
    this.mandiService.getMarkets().subscribe(m => this.trendMarkets = m);
    this.loadTrends();
  }

  // SVG Chart helpers
  get svgPath(): string {
    const pts = this.trendData?.trends;
    if (!pts || pts.length < 2) return '';
    const prices = pts.map(p => p.modal_price);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const range = maxP - minP || 1;
    const w = this.CHART_W - this.CHART_PAD * 2;
    const h = this.CHART_H - this.CHART_PAD * 2;
    const points = pts.map((p, i) => {
      const x = this.CHART_PAD + (i / (pts.length - 1)) * w;
      const y = this.CHART_PAD + h - ((p.modal_price - minP) / range) * h;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return `M ${points.join(' L ')}`;
  }

  get svgMinLabel(): string {
    const pts = this.trendData?.trends;
    if (!pts?.length) return '';
    return `₹${Math.min(...pts.map(p => p.modal_price)).toLocaleString('en-IN')}`;
  }

  get svgMaxLabel(): string {
    const pts = this.trendData?.trends;
    if (!pts?.length) return '';
    return `₹${Math.max(...pts.map(p => p.modal_price)).toLocaleString('en-IN')}`;
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  getCropEmoji(name: string): string {
    return this.cropEmojiMap[name] || '🌿';
  }

  formatPrice(p: number): string {
    return new Intl.NumberFormat('en-IN').format(Math.round(p));
  }

  formatDate(d: string | null): string {
    if (!d) return 'Never';
    return new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  }

  alertTypeLabel(t: string): string {
    return t === 'high' ? 'Rising' : 'Falling';
  }

  logout(): void {
    this.authService.logout();
  }

  goToProfile(): void {
    this.router.navigate(['/profile']);
  }

  // ── My Products ────────────────────────────────────────────────────────────

  loadMyRates(): void {
    this.isMyRatesLoading = true;
    this.mandiService.getPreferences().subscribe({
      next: prefs => {
        this.preferences = prefs;
        if (prefs.length > 0) {
          this.mandiService.getMyRates().subscribe({
            next: r => { this.myRates = r; this.isMyRatesLoading = false; },
            error: () => { this.isMyRatesLoading = false; },
          });
        } else {
          this.isMyRatesLoading = false;
        }
      },
      error: () => { this.isMyRatesLoading = false; },
    });
  }

  addPreference(): void {
    const commodity = this.newCommodity.trim();
    if (!commodity) return;
    this.addError = '';
    this.addSuccess = '';
    this.mandiService.addPreference(commodity).subscribe({
      next: pref => {
        this.preferences.push(pref);
        this.newCommodity = '';
        this.addSuccess = `${pref.commodity} added to your products.`;
        this.loadMyRates();
      },
      error: err => {
        this.addError = err.error?.error || 'Could not add product. Try again.';
      },
    });
  }

  removePreferenceByCommodity(commodity: string): void {
    const pref = this.preferences.find(p => p.commodity === commodity);
    if (pref) this.removePreference(pref);
  }

  removePreference(pref: UserPreference): void {
    this.mandiService.deletePreference(pref.id).subscribe({
      next: () => {
        this.preferences = this.preferences.filter(p => p.id !== pref.id);
        if (this.myRates) {
          this.myRates.rates = this.myRates.rates.filter(r => r.commodity !== pref.commodity);
        }
      },
      error: () => {},
    });
  }

  getScopeLabel(scope: string): string {
    if (scope === 'district')  return 'In your district';
    if (scope === 'state')     return 'In your state';
    if (scope === 'national')  return 'National average';
    return 'No data found';
  }

  getScopeClass(scope: string): string {
    if (scope === 'district') return 'scope-district';
    if (scope === 'state')    return 'scope-state';
    return 'scope-none';
  }
}
