import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessibilityController } from './accessibility.controller';
import { RoutingService } from './routing.service';
import { Road } from '../entities/road.entity';

// Accessibility module configuration
@Module({
    imports: [TypeOrmModule.forFeature([Road])],
    controllers: [AccessibilityController],
    providers: [RoutingService],
})
export class AccessibilityModule { }
