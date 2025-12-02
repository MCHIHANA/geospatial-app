import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DistrictsController } from './districts.controller';
import { DistrictsService } from './districts.service';
import { District } from '../entities/district.entity';
import { Facility } from '../entities/facility.entity';

@Module({
    imports: [TypeOrmModule.forFeature([District, Facility])],
    controllers: [DistrictsController],
    providers: [DistrictsService],
})
export class DistrictsModule {}
