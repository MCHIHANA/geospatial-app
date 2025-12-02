import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

// Main application controller
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  // Root endpoint
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  // Health check endpoint
  @Get('health')
  getHealth() {
    const healthStatus = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'GeoAccess API',
      version: '1.0.0'
    };
    return healthStatus;
  }
}
