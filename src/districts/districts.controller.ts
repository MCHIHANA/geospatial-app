import { Controller, Get, Query } from '@nestjs/common';
import { DistrictsService } from './districts.service';

@Controller('districts')
export class DistrictsController {
    constructor(private readonly districtsService: DistrictsService) {}

    @Get()
    async getAllDistricts() {
        return this.districtsService.getAllDistricts();
    }

    @Get('search')
    async searchDistrict(@Query('name') name: string) {
        if (!name) {
            return { error: 'District name is required' };
        }
        return this.districtsService.getDistrictByName(name);
    }

    @Get('facilities')
    async getFacilitiesInDistrict(@Query('name') name: string) {
        if (!name) {
            return { error: 'District name is required' };
        }
        return this.districtsService.getFacilitiesInDistrict(name);
    }
}
