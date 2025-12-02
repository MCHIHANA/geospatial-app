import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

// Facility entity model
@Entity()
export class Facility {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column()
    type: string;

    @Column('float')
    lat: number;

    @Column('float')
    lng: number;

    @Column({ nullable: true })
    amenity: string;

    @Column({ nullable: true })
    district: string;
}
