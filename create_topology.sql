-- GeoAccess Road Network Topology Creation
-- Run this after importing road data

-- Step 1: Add routing columns
ALTER TABLE road ADD COLUMN IF NOT EXISTS source INTEGER;
ALTER TABLE road ADD COLUMN IF NOT EXISTS target INTEGER;
ALTER TABLE road ADD COLUMN IF NOT EXISTS cost DOUBLE PRECISION;
ALTER TABLE road ADD COLUMN IF NOT EXISTS reverse_cost DOUBLE PRECISION;

-- Step 2: Create network topology
-- This connects road segments at their endpoints
SELECT pgr_createTopology('road', 0.00001, 'geometry', 'id', clean := true);

-- Step 3: Analyze the network
SELECT pgr_analyzeGraph('road', 0.00001, 'geometry', 'id');

-- Step 4: Calculate costs based on road length and type
UPDATE road SET cost = 
    CASE 
        WHEN type ILIKE '%motorway%' THEN ST_Length(geometry::geography) / (100000.0/60.0)
        WHEN type ILIKE '%trunk%' THEN ST_Length(geometry::geography) / (80000.0/60.0)
        WHEN type ILIKE '%primary%' THEN ST_Length(geometry::geography) / (60000.0/60.0)
        WHEN type ILIKE '%secondary%' THEN ST_Length(geometry::geography) / (50000.0/60.0)
        WHEN type ILIKE '%tertiary%' THEN ST_Length(geometry::geography) / (40000.0/60.0)
        WHEN type ILIKE '%residential%' THEN ST_Length(geometry::geography) / (30000.0/60.0)
        WHEN type ILIKE '%track%' THEN ST_Length(geometry::geography) / (20000.0/60.0)
        ELSE ST_Length(geometry::geography) / (30000.0/60.0)
    END
WHERE geometry IS NOT NULL;

-- Step 5: Set reverse cost (bidirectional by default)
UPDATE road SET reverse_cost = cost WHERE cost IS NOT NULL;

-- Step 6: Create indexes for performance
CREATE INDEX IF NOT EXISTS road_source_idx ON road(source);
CREATE INDEX IF NOT EXISTS road_target_idx ON road(target);
CREATE INDEX IF NOT EXISTS road_geometry_gist_idx ON road USING GIST(geometry);
CREATE INDEX IF NOT EXISTS road_type_idx ON road(type);

-- Step 7: Update statistics
ANALYZE road;

-- Step 8: Show summary
SELECT 
    COUNT(*) as total_segments,
    COUNT(DISTINCT source) as unique_sources,
    COUNT(DISTINCT target) as unique_targets,
    COUNT(*) FILTER (WHERE cost IS NOT NULL) as segments_with_cost,
    MIN(cost) as min_cost_minutes,
    MAX(cost) as max_cost_minutes,
    AVG(cost) as avg_cost_minutes
FROM road;

-- Step 9: Check connectivity
SELECT 
    component,
    COUNT(*) as segment_count
FROM pgr_connectedComponents(
    'SELECT id, source, target, cost, reverse_cost FROM road WHERE cost IS NOT NULL'
)
GROUP BY component
ORDER BY segment_count DESC
LIMIT 10;

PRINT 'Topology creation complete!';
PRINT 'You can now use pgr_dijkstra and other routing functions.';
