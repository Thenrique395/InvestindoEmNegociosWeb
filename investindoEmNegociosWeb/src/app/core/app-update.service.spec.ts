import { DestroyRef } from '@angular/core';
import { NavigationStart, Router, Event as RouterEvent } from '@angular/router';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { AppUpdateService } from './app-update.service';

describe('AppUpdateService (OPS-6)', () => {
  let versionUpdates: Subject<VersionEvent>;
  let unrecoverable: Subject<unknown>;
  let routerEvents: Subject<RouterEvent>;
  let location: jasmine.SpyObj<Location>;
  let destroy: () => void;

  function build(platform: 'browser' | 'server' = 'browser', enabled = true): AppUpdateService {
    versionUpdates = new Subject<VersionEvent>();
    unrecoverable = new Subject<unknown>();
    routerEvents = new Subject<RouterEvent>();
    location = jasmine.createSpyObj<Location>('Location', ['assign', 'reload']);
    const swUpdate = {
      isEnabled: enabled,
      versionUpdates,
      unrecoverable,
      checkForUpdate: jasmine.createSpy('checkForUpdate').and.resolveTo(false)
    } as unknown as SwUpdate;
    const router = { events: routerEvents } as unknown as Router;
    const doc = { location } as unknown as Document;
    const callbacks: (() => void)[] = [];
    const destroyRef = { onDestroy: (cb: () => void) => { callbacks.push(cb); return () => undefined; } } as unknown as DestroyRef;
    destroy = () => callbacks.forEach((cb) => cb());
    return new AppUpdateService(swUpdate, router, doc, platform as unknown as object, destroyRef);
  }

  afterEach(() => destroy?.());

  it('não recarrega nada enquanto não há versão nova', () => {
    const service = build();
    service.start();

    routerEvents.next(new NavigationStart(1, '/despesas'));

    expect(location.assign).not.toHaveBeenCalled();
  });

  it('com versão nova pronta, a próxima navegação carrega a URL de destino por completo', () => {
    const service = build();
    service.start();

    versionUpdates.next({ type: 'VERSION_READY' } as VersionEvent);
    routerEvents.next(new NavigationStart(2, '/receitas'));

    expect(service.isUpdateReady).toBeTrue();
    expect(location.assign).toHaveBeenCalledWith('/receitas');
  });

  it('ignora eventos de versão que não são VERSION_READY', () => {
    const service = build();
    service.start();

    versionUpdates.next({ type: 'VERSION_DETECTED' } as VersionEvent);
    routerEvents.next(new NavigationStart(3, '/receitas'));

    expect(location.assign).not.toHaveBeenCalled();
  });

  it('recarrega na hora se o service worker ficar irrecuperável', () => {
    build().start();

    unrecoverable.next({});

    expect(location.reload).toHaveBeenCalled();
  });

  it('não faz nada no servidor (SSR) nem com o service worker desligado', () => {
    const ssr = build('server');
    ssr.start();
    versionUpdates.next({ type: 'VERSION_READY' } as VersionEvent);
    expect(ssr.isUpdateReady).toBeFalse();

    const dev = build('browser', false);
    dev.start();
    versionUpdates.next({ type: 'VERSION_READY' } as VersionEvent);
    expect(dev.isUpdateReady).toBeFalse();
  });
});
