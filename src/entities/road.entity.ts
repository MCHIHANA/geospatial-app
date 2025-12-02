import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Road entity representing road network data
 * Contains geometric information and road properties
 */
@Entity()
export class Road {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ nullable: true })
    name: string;

    @Column({ nullable: true })
    type: string;

    @Column('float', { nullable: true })
    length: number;

    @Column('float', { nullable: true })
    speed_limit: number;

    @Column('text')
    geometry: string;

    @Column('float')
    start_lng: number;

    @Column('float')
    start_lat: number;

    @Column('float')
    end_lng: number;

    @Column('float')
    end_lat: number;
}
