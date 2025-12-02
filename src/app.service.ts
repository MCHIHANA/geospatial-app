import { Injectable } from '@nestjs/common';

// Main application service
@Injectable()
export class AppService {
  getHello(): string {
    return 'Hello World!';
  }
}
