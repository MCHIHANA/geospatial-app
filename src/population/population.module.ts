import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PopulationController } from './population.controller';
import { GeocodingService } from './geocoding.service';
import { Population } from '../entities/population.entity';
import { Facility } from '../entities/facility.entity';

// Population module configuration
@Module({
    imports: [TypeOrmModule.forFeature([Population, Facility])],
    controllers: [PopulationController],
    providers: [GeocodingService],
    exports: [GeocodingService],
})
export class PopulationModule { }
