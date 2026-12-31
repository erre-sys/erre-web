import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { AuthService } from '../core/auth/auth.service';
import { ICONS } from '../core/theme/icons';
import { SettingsMenu } from './settings-menu';

async function render(roles: string[]) {
  TestBed.resetTestingModule();
  await TestBed.configureTestingModule({
    imports: [SettingsMenu],
    providers: [
      provideRouter([]),
      provideNzIcons(ICONS),
      { provide: AuthService, useValue: { roles: signal(roles) } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(SettingsMenu);
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).querySelector('button');
}

describe('SettingsMenu', () => {
  it('shows the gear to the ADMIN', async () => {
    const gear = await render(['ADMIN']);

    expect(gear?.getAttribute('aria-label')).toBe('Configuración');
  });

  it('is not there for who may change no setting', async () => {
    expect(await render(['CAJERO'])).toBeNull();
    expect(await render(['VENDEDOR'])).toBeNull();
  });
});
