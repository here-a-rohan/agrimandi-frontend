import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';

export interface MandiPrice {
  id: number;
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade: string;
  arrival_date: string;
  min_price: number;
  max_price: number;
  modal_price: number;
}

export interface PricesListResponse {
  total: number;
  data: MandiPrice[];
}

export interface CropInfo {
  name: string;
  emoji: string;
}

export interface AlertItem {
  id: number;
  crop: string;
  mandi_name: string;
  state: string;
  alert_type: string;
  message: string;
  price: number;
  change_percent: number;
  arrival_date: string;
}

export interface TrendPoint {
  date: string;
  modal_price: number;
  min_price: number;
  max_price: number;
}

export interface TrendResponse {
  commodity: string;
  market: string;
  trends: TrendPoint[];
}

export interface SyncStatus {
  last_sync: string | null;
  records_added: number | null;
  status: string | null;
  total_records: number;
}

export interface SyncResult {
  status: string;
  added: number;
  skipped: number;
  total_fetched: number;
  error: string | null;
}

export interface UserPreference {
  id: number;
  commodity: string;
  added_on: string;
}

export interface MyRate {
  commodity: string;
  modal_price: number | null;
  min_price: number | null;
  max_price: number | null;
  arrival_date: string;
  scope: 'district' | 'state' | 'national' | 'not_found';
  market_count: number;
  best_market: string | null;
  best_state: string | null;
}

export interface MyRatesResponse {
  district: string | null;
  state: string | null;
  rates: MyRate[];
  message?: string;
}

export interface PriceFilters {
  state?: string;
  district?: string;
  crop?: string;
  market?: string;
  search?: string;
  latest_only?: boolean;
  skip?: number;
  limit?: number;
}

@Injectable({ providedIn: 'root' })
export class MandiService {
  private base = `${environment.apiUrl}/mandi`;

  constructor(private http: HttpClient) {}

  /** Public endpoint — no auth required. Used by the landing page. */
  getTopPrices() {
    return this.http.get<MandiPrice[]>(`${this.base}/top`);
  }

  getPrices(filters: PriceFilters = {}) {
    let params = new HttpParams();
    if (filters.state)    params = params.set('state', filters.state);
    if (filters.district) params = params.set('district', filters.district);
    if (filters.crop)     params = params.set('crop', filters.crop);
    if (filters.market)   params = params.set('market', filters.market);
    if (filters.search)   params = params.set('search', filters.search);
    if (filters.skip !== undefined)  params = params.set('skip', filters.skip);
    if (filters.limit !== undefined) params = params.set('limit', filters.limit);
    params = params.set('latest_only', filters.latest_only !== false ? 'true' : 'false');
    return this.http.get<PricesListResponse>(`${this.base}/prices`, { params });
  }

  getStates() {
    return this.http.get<string[]>(`${this.base}/states`);
  }

  getDistricts(state?: string) {
    let params = new HttpParams();
    if (state) params = params.set('state', state);
    return this.http.get<string[]>(`${this.base}/districts`, { params });
  }

  getCrops() {
    return this.http.get<CropInfo[]>(`${this.base}/crops`);
  }

  getMarkets(state?: string, district?: string) {
    let params = new HttpParams();
    if (state)    params = params.set('state', state);
    if (district) params = params.set('district', district);
    return this.http.get<string[]>(`${this.base}/markets`, { params });
  }

  getTrends(commodity: string, market?: string, state?: string) {
    let params = new HttpParams();
    if (market) params = params.set('market', market);
    if (state)  params = params.set('state', state);
    return this.http.get<TrendResponse>(`${this.base}/trends/${encodeURIComponent(commodity)}`, { params });
  }

  getAlerts() {
    return this.http.get<AlertItem[]>(`${this.base}/alerts`);
  }

  getSyncStatus() {
    return this.http.get<SyncStatus>(`${this.base}/sync/status`);
  }

  getPreferences() {
    return this.http.get<UserPreference[]>(`${environment.apiUrl}/preferences`);
  }

  addPreference(commodity: string) {
    return this.http.post<UserPreference>(`${environment.apiUrl}/preferences`, { commodity });
  }

  deletePreference(id: number) {
    return this.http.delete<{ message: string }>(`${environment.apiUrl}/preferences/${id}`);
  }

  getMyRates() {
    return this.http.get<MyRatesResponse>(`${environment.apiUrl}/preferences/rates`);
  }

  triggerSync(state?: string) {
    let params = new HttpParams();
    if (state) params = params.set('state', state);
    return this.http.post<SyncResult>(`${this.base}/sync`, null, { params });
  }
}
