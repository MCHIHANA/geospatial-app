import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

/**
 * Main application controller
 * Handles root endpoints and health checks
 */
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /**
   * Root endpoint returning welcome message
   */
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  /**
   * Health check endpoint for monitoring
   */
  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'GeoAccess API',
      version: '1.0.0'
    };
  }
}
