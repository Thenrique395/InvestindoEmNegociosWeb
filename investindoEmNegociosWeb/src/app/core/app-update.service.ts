import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter, interval } from 'rxjs';

/** Intervalo de checagem de versão nova para abas que ficam abertas por muito tempo. */
export const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

/**
 * OPS-6: depois de um deploy, o service worker baixava a versão nova mas continuava servindo
 * a antiga até o usuário fechar todas as abas. Nada avisava e nada recarregava.
 *
 * Estratégia: quando a versão nova fica pronta, a PRÓXIMA navegação entre telas vira um
 * carregamento completo da URL de destino. É um momento seguro: o usuário já está saindo da
 * tela, então não perde o que estava preenchendo. Se o SW entrar em estado irrecuperável
 * (cache corrompido), recarrega na hora.
 *
 * DestroyRef por construtor (não inject() em campo): specs instanciam serviços com `new`.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private updateReady = false;
  private started = false;

  constructor(
    private readonly swUpdate: SwUpdate,
    private readonly router: Router,
    @Inject(DOCUMENT) private readonly document: Document,
    @Inject(PLATFORM_ID) private readonly platformId: object,
    private readonly destroyRef: DestroyRef
  ) {}

  get isUpdateReady(): boolean {
    return this.updateReady;
  }

  start(): void {
    if (this.started || !isPlatformBrowser(this.platformId) || !this.swUpdate.isEnabled) return;
    this.started = true;

    this.swUpdate.versionUpdates
      .pipe(
        filter((event): event is VersionReadyEvent => event.type === 'VERSION_READY'),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => (this.updateReady = true));

    this.swUpdate.unrecoverable
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.document.location.reload());

    this.router.events
      .pipe(
        filter((event): event is NavigationStart => event instanceof NavigationStart),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((event) => {
        if (this.updateReady) this.document.location.assign(event.url);
      });

    interval(UPDATE_CHECK_INTERVAL_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.swUpdate.checkForUpdate().catch(() => {
          // Sem rede ou SW indisponível: tenta de novo no próximo intervalo.
        });
      });
  }
}
