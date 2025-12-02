import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

/**
 * District entity representing administrative boundaries
 * Contains geometric data and boundary information
 */
@Entity('districts')
export class District {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    shapeName: string;

    @Column({ nullable: true })
    shapeGroup: string;

    @Column({ nullable: true })
    shapeType: string;

    @Column('text')
    geometry: string; // Store as GeoJSON string for SQLite

    @Column({ type: 'float', nullable: true })
    area: number;

    @Column({ type: 'float', nullable: true })
    minLat: number;

    @Column({ type: 'float', nullable: true })
    maxLat: number;

    @Column({ type: 'float', nullable: true })
    minLng: number;

    @Column({ type: 'float', nullable: true })
    maxLng: number;
}
