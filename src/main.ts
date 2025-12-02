// Application entry point
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  // Create NestJS application instance
  const app = await NestFactory.create(AppModule);
  // Enable CORS for frontend access
  app.enableCors();
  const port = process.env.PORT ?? 4000;
  await app.listen(port);
}
bootstrap();
