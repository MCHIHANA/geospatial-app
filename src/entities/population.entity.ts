import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Population entity representing demographic data points
 * Contains population counts and geographic coordinates
 */
@Entity()
export class Population {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ nullable: true })
    name: string;

    @Column('float', { nullable: true })
    population_count: number | null;

    @Column('float')
    lng: number;

    @Column('float')
    lat: number;
}
