import { Injectable, inject } from '@angular/core';
import type { MatchHistoryResponse } from '@obp/shared';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

/** Datos del jugador con sesión iniciada que no forman parte del estado de autenticación. */
@Injectable({ providedIn: 'root' })
export class MeService {
  private readonly api = inject(ApiService);

  matches(): Observable<MatchHistoryResponse> {
    return this.api.get<MatchHistoryResponse>('/api/me/matches');
  }
}
