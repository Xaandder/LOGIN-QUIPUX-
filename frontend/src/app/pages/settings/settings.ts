import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { CpuDifficulty } from '@obp/shared';
import { AuthService } from '../../core/auth/auth.service';

const PLAYER_NAME_KEY = 'obp.cpu.playerName';
const DIFFICULTY_KEY = 'obp.cpu.difficulty';
const MOTION_KEY = 'obp.reduceMotion';

const DIFFICULTIES: readonly { id: CpuDifficulty; name: string }[] = [
  { id: 'easy', name: 'Fácil' },
  { id: 'normal', name: 'Normal' },
  { id: 'hard', name: 'Difícil' },
];

function read(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // La preferencia solo dura la sesión si el navegador bloquea el almacenamiento.
  }
}

/** Preferencias locales del juego. No sustituye la configuración del servidor. */
@Component({
  selector: 'app-settings',
  imports: [RouterLink, FormsModule],
  templateUrl: './settings.html',
  styleUrl: './settings.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Settings implements OnInit {
  private readonly document = inject(DOCUMENT);
  protected readonly auth = inject(AuthService);

  protected readonly difficulties = DIFFICULTIES;
  protected playerName = read(PLAYER_NAME_KEY, 'Pirata');
  protected difficulty = signal<CpuDifficulty>(
    read(DIFFICULTY_KEY, 'normal') === 'hard'
      ? 'hard'
      : read(DIFFICULTY_KEY, 'normal') === 'easy'
        ? 'easy'
        : 'normal',
  );
  protected reduceMotion = signal(read(MOTION_KEY, 'false') === 'true');
  protected saved = signal(false);

  ngOnInit(): void {
    this.applyMotion();
    void this.auth.refresh();
  }

  protected setDifficulty(value: CpuDifficulty): void {
    this.difficulty.set(value);
    this.saved.set(false);
  }

  protected toggleMotion(): void {
    this.reduceMotion.update((value) => !value);
    this.applyMotion();
    this.saved.set(false);
  }

  protected save(): void {
    write(PLAYER_NAME_KEY, this.playerName.trim().slice(0, 24) || 'Pirata');
    write(DIFFICULTY_KEY, this.difficulty());
    write(MOTION_KEY, String(this.reduceMotion()));
    this.applyMotion();
    this.saved.set(true);
  }

  private applyMotion(): void {
    this.document.documentElement.classList.toggle('reduce-motion', this.reduceMotion());
  }
}
