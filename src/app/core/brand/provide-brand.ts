import {
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { TitleStrategy } from '@angular/router';
import { BrandTitleStrategy } from './brand-title-strategy';
import { BrandService } from './brand.service';

/** Loads the brand of the business before the app starts, and puts its name in the tab title. */
export function provideBrand(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: TitleStrategy, useClass: BrandTitleStrategy },
    provideAppInitializer(() => inject(BrandService).load()),
  ]);
}
