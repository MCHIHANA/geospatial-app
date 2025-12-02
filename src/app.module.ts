import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

// Controllers and Services
import { AppController } from './app.controller';
import { AppService } from './app.service';

// Feature Modules
import { FacilitiesModule } from './facilities/facilities.module';
import { AccessibilityModule } from './accessibility/accessibility.module';
import { PopulationModule } from './population/population.module';
import { DistrictsModule } from './districts/districts.module';

// Database Entities
import { Facility } from './entities/facility.entity';
import { Road } from './entities/road.entity';
import { Population } from './entities/population.entity';
import { District } from './entities/district.entity';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'sqlite',
      database: 'geospatial.db',
      entities: [Facility, Road, Population, District],
      synchronize: true,
      logging: false,
    }),
    FacilitiesModule,
    AccessibilityModule,
    PopulationModule,
    DistrictsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
