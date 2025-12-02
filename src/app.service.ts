import { Injectable } from '@nestjs/common';

/**
 * Main application service
 * Provides core application functionality
 */
@Injectable()
export class AppService {
  /**
   * Returns a welcome message
   * @returns Welcome message string
   */
  getHello(): string {
    return 'Welcome to GeoAccess API - Geospatial Accessibility Analysis Server';
  }
}
