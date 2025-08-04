interface RacingLinePoint {
    x: number;
    y: number;
    timestamp: number;
    speed: number;
    throttle: number;
    brake: number;
    steeringWheelAngle: number;
    lapDistPct: number;
    lapNumber: number;
}

interface LapData {
    lapNumber: number;
    lapTime: number;
    points: RacingLinePoint[];
    maxSpeed: number;
    avgSpeed: number;
}

// Simplified IBT header structure based on iRacing SDK
interface IBTHeader {
    version: number;
    status: number;
    tickRate: number;
    sessionInfoUpdate: number;
    sessionInfoLength: number;
    sessionInfoOffset: number;
    numVars: number;
    varHeaderOffset: number;
    numBuf: number;
    bufLength: number;
    bufOffset: number;
}

interface VarHeader {
    type: number;
    offset: number;
    count: number;
    name: string;
    desc: string;
    unit: string;
}

class SimplifiedIBTParser {
    private buffer: Buffer;
    private header: IBTHeader | null = null;
    private variables: Map<string, VarHeader> = new Map();
    private sessionInfo: any = null;

    constructor(buffer: Buffer) {
        this.buffer = buffer;
    }

    parse(): { laps: LapData[], allPoints: RacingLinePoint[] } {
        try {
            console.log(`Parsing IBT buffer: ${this.buffer.length} bytes`);

            // Try to parse IBT header
            if (!this.parseHeader()) {
                throw new Error('Could not parse IBT header');
            }

            // Parse session info
            this.parseSessionInfo();

            // Parse variable headers
            this.parseVariableHeaders();

            console.log(`Found ${this.variables.size} variables`);

            // Extract telemetry data
            const telemetryData = this.extractTelemetryData();

            if (telemetryData.length === 0) {
                throw new Error('No telemetry data extracted from IBT file');
            }

            // Group by laps
            const { laps, allPoints } = this.groupDataIntoLaps(telemetryData);

            console.log(`Successfully parsed IBT file: ${laps.length} laps, ${allPoints.length} total points`);
            return { laps, allPoints };

        } catch (error) {
            console.error('Error parsing IBT file:', error);
            throw error;
        }
    }

    private parseHeader(): boolean {
        try {
            // Try different header interpretations
            let headerOffset = 0;

            // Check for iRSDK signature
            const possibleMagic = this.buffer.slice(0, 4).toString('ascii');
            if (possibleMagic === 'irsdk' || possibleMagic === 'rsdk') {
                headerOffset = 4;
            }

            this.header = {
                version: this.buffer.readInt32LE(headerOffset),
                status: this.buffer.readInt32LE(headerOffset + 4),
                tickRate: this.buffer.readInt32LE(headerOffset + 8),
                sessionInfoUpdate: this.buffer.readInt32LE(headerOffset + 12),
                sessionInfoLength: this.buffer.readInt32LE(headerOffset + 16),
                sessionInfoOffset: this.buffer.readInt32LE(headerOffset + 20),
                numVars: this.buffer.readInt32LE(headerOffset + 24),
                varHeaderOffset: this.buffer.readInt32LE(headerOffset + 28),
                numBuf: this.buffer.readInt32LE(headerOffset + 32),
                bufLength: this.buffer.readInt32LE(headerOffset + 36),
                bufOffset: this.buffer.readInt32LE(headerOffset + 40)
            };

            // Validate header values are reasonable
            const isValid = this.header.sessionInfoLength >= 0 &&
                this.header.sessionInfoLength < 100000 &&
                this.header.numVars >= 0 &&
                this.header.numVars < 1000 &&
                this.header.bufLength > 0;

            if (isValid) {
                console.log('IBT Header parsed successfully:', {
                    version: this.header.version,
                    numVars: this.header.numVars,
                    sessionInfoLength: this.header.sessionInfoLength,
                    bufLength: this.header.bufLength,
                    bufOffset: this.header.bufOffset,
                    varHeaderOffset: this.header.varHeaderOffset
                });
                return true;
            } else {
                console.warn('Header values seem invalid');
                return false;
            }
        } catch (error) {
            console.error('Error parsing header:', error);
            return false;
        }
    }

    private parseSessionInfo(): void {
        if (!this.header || this.header.sessionInfoLength <= 0) return;

        try {
            const sessionInfoBuffer = this.buffer.slice(
                this.header.sessionInfoOffset,
                this.header.sessionInfoOffset + this.header.sessionInfoLength
            );

            const sessionInfoStr = sessionInfoBuffer.toString('ascii').replace(/\0/g, '');

            // Basic YAML parsing for session info
            const lines = sessionInfoStr.split('\n');
            this.sessionInfo = {};

            for (const line of lines) {
                if (line.includes(':')) {
                    const [key, value] = line.split(':').map(s => s.trim());
                    if (key && value) {
                        this.sessionInfo[key] = value.replace(/['"]/g, '');
                    }
                }
            }

            console.log('Session info parsed:', Object.keys(this.sessionInfo).length, 'properties');
        } catch (error) {
            console.error('Error parsing session info:', error);
        }
    }

    private parseVariableHeaders(): void {
        if (!this.header || this.header.numVars <= 0) return;

        try {
            let offset = this.header.varHeaderOffset;

            console.log(`Parsing ${this.header.numVars} variables starting at offset ${offset}`);

            // Try different variable header sizes (144 is standard but may vary)
            const headerSizes = [144, 148, 140, 152];

            for (const headerSize of headerSizes) {
                this.variables.clear();
                offset = this.header.varHeaderOffset;

                console.log(`Trying header size: ${headerSize}`);

                for (let i = 0; i < this.header.numVars && offset + headerSize <= this.buffer.length; i++) {
                    const type = this.buffer.readInt32LE(offset);
                    const varOffset = this.buffer.readInt32LE(offset + 4);
                    const count = this.buffer.readInt32LE(offset + 8);

                    // Try different string positions
                    let name = '';
                    const stringOffsets = [12, 16, 20]; // Try different alignments

                    for (const strOffset of stringOffsets) {
                        name = '';
                        for (let j = 0; j < 32; j++) {
                            const char = this.buffer.readUInt8(offset + strOffset + j);
                            if (char === 0) break;
                            if (char >= 32 && char <= 126) { // Printable ASCII
                                name += String.fromCharCode(char);
                            } else if (name.length > 0) {
                                break; // Stop at first non-printable after finding printable chars
                            }
                        }
                        if (name.length > 2 && /^[a-zA-Z]/.test(name)) {
                            break; // Found a good name
                        }
                    }

                    // Only log first few and key variables
                    if (i < 5 || name.includes('Speed') || name.includes('Throttle') || name.includes('Brake') || name.includes('CarIdx') || name.includes('Lap') || name.includes('Lat') || name.includes('Lon')) {
                        console.log(`Variable ${i}: type=${type}, offset=${varOffset}, count=${count}, name="${name}"`);
                    }

                    if (name && name.length > 2 && /^[a-zA-Z]/.test(name)) {
                        this.variables.set(name, {
                            type,
                            offset: varOffset,
                            count,
                            name,
                            desc: '',
                            unit: ''
                        });
                    }

                    offset += headerSize;
                }

                if (this.variables.size > 5) {
                    console.log(`Success with header size ${headerSize}: found ${this.variables.size} variables`);
                    break; // Found a working header size
                }
            }

            // If still no success, try scanning for known variable names
            if (this.variables.size === 0) {
                console.log('Scanning buffer for known variable names...');
                this.scanForVariables();
            }

            console.log(`Final result: Parsed ${this.variables.size} variables:`, Array.from(this.variables.keys()).slice(0, 10));
        } catch (error) {
            console.error('Error parsing variable headers:', error);
        }
    }

    private scanForVariables(): void {
        // Scan the buffer for known iRacing variable names
        const knownVars = ['Speed', 'Throttle', 'Brake', 'SteeringWheelAngle', 'LapDistPct', 'Lap', 'CarIdxX', 'CarIdxY', 'LatLon'];
        const bufferStr = this.buffer.toString('ascii', this.header!.varHeaderOffset, this.header!.varHeaderOffset + 10000);

        for (const varName of knownVars) {
            const index = bufferStr.indexOf(varName);
            if (index >= 0) {
                // Found variable name, try to extract its header info
                const nameOffset = this.header!.varHeaderOffset + index;
                const headerStart = Math.floor(nameOffset / 144) * 144; // Align to header boundary

                try {
                    const type = this.buffer.readInt32LE(headerStart);
                    const varOffset = this.buffer.readInt32LE(headerStart + 4);
                    const count = this.buffer.readInt32LE(headerStart + 8);

                    this.variables.set(varName, {
                        type,
                        offset: varOffset,
                        count,
                        name: varName,
                        desc: '',
                        unit: ''
                    });

                    console.log(`Found ${varName} at offset ${varOffset}, type ${type}`);
                } catch (e) {
                    // Create with default values
                    this.variables.set(varName, {
                        type: 4, // float
                        offset: 100 + this.variables.size * 4,
                        count: 1,
                        name: varName,
                        desc: '',
                        unit: ''
                    });
                }
            }
        }
    }

    private extractTelemetryData(): RacingLinePoint[] {
        const points: RacingLinePoint[] = [];

        if (!this.header || this.header.bufLength <= 0) {
            return points;
        }

        try {
            // Key variables we need
            const speedVar = this.variables.get('Speed') || this.variables.get('VehicleSpeed');
            const throttleVar = this.variables.get('Throttle');
            const brakeVar = this.variables.get('Brake');
            const steeringVar = this.variables.get('SteeringWheelAngle') || this.variables.get('SteerAngle') || this.variables.get('Steer');
            const lapDistVar = this.variables.get('LapDistPct');
            const lapVar = this.variables.get('Lap') || this.variables.get('LapCurrent');

            // Position variables (try multiple options, including GPS coordinates)
            const xVar = this.variables.get('Lon') || this.variables.get('CarIdxX') || this.variables.get('PosX') || this.variables.get('VehicleX');
            const yVar = this.variables.get('Lat') || this.variables.get('CarIdxY') || this.variables.get('PosY') || this.variables.get('VehicleY');

            if (!speedVar || !xVar || !yVar) {
                console.error('Required telemetry variables not found!');
                console.error('Speed variable:', speedVar ? speedVar.name : 'NOT FOUND');
                console.error('X variable:', xVar ? xVar.name : 'NOT FOUND');
                console.error('Y variable:', yVar ? yVar.name : 'NOT FOUND');
                console.error('Available variables:', Array.from(this.variables.keys()));
                throw new Error('Required telemetry variables (Speed, X, Y coordinates) not found in IBT file');
            }

            console.log(`Using coordinates: X="${xVar.name}" Y="${yVar.name}" Speed="${speedVar.name}"`);
            console.log(`Variable types: X(type=${xVar.type}) Y(type=${yVar.type}) Speed(type=${speedVar.type})`);

            // Calculate number of samples
            const sampleSize = this.header.bufLength;

            // Calculate correct telemetry data start location
            // Telemetry data comes after session info and variable headers
            const sessionInfoEnd = this.header.sessionInfoOffset + this.header.sessionInfoLength;
            const varHeadersEnd = this.header.varHeaderOffset + (this.header.numVars * 144);
            const calculatedDataStart = Math.max(sessionInfoEnd, varHeadersEnd);

            // Use calculated start if bufOffset seems wrong (like 0)
            const dataStart = this.header.bufOffset > 1000 ? this.header.bufOffset : calculatedDataStart;

            const availableData = this.buffer.length - dataStart;
            const numSamples = Math.floor(availableData / sampleSize);

            console.log(`Extracting ${numSamples} telemetry samples (sample size: ${sampleSize})...`);
            console.log(`Header bufOffset: ${this.header.bufOffset}, calculated start: ${calculatedDataStart}, using: ${dataStart}`);
            console.log(`Session info ends at: ${sessionInfoEnd}, variable headers end at: ${varHeadersEnd}`);
            console.log(`Available data: ${availableData} bytes, buffer total: ${this.buffer.length} bytes`);

            for (let i = 0; i < Math.min(numSamples, 10000); i++) { // Limit to 10k samples
                const sampleOffset = dataStart + (i * sampleSize);

                if (sampleOffset + sampleSize > this.buffer.length) {
                    break;
                }

                try {
                    const speed = this.readVarValue(sampleOffset, speedVar) * 2.237; // m/s to mph
                    const x = this.readVarValue(sampleOffset, xVar);
                    const y = this.readVarValue(sampleOffset, yVar);
                    const throttle = (throttleVar ? this.readVarValue(sampleOffset, throttleVar) : 0) * 100; // to percentage
                    const brake = (brakeVar ? this.readVarValue(sampleOffset, brakeVar) : 0) * 100; // to percentage
                    const steeringWheelAngle = (steeringVar ? this.readVarValue(sampleOffset, steeringVar) : 0) * 180 / Math.PI; // radians to degrees
                    const lapDistPct = lapDistVar ? this.readVarValue(sampleOffset, lapDistVar) : (i % 1000) / 1000;
                    const lap = lapVar ? Math.floor(this.readVarValue(sampleOffset, lapVar)) : Math.floor(i / 1000) + 1;

                    // Skip invalid data - be GPS coordinate aware
                    if (isNaN(speed) || isNaN(x) || isNaN(y) || speed > 300) {
                        continue;
                    }

                    // Check if coordinates are reasonable (GPS coordinates vs track coordinates)
                    const isGPS = (Math.abs(y) <= 90 && Math.abs(x) <= 180); // Lat/Lon ranges
                    const isTrackCoord = (Math.abs(x) <= 10000 && Math.abs(y) <= 10000); // Track coordinate ranges

                    if (!isGPS && !isTrackCoord) {
                        continue; // Skip unreasonable coordinates
                    }

                    // For GPS coordinates, validate they are reasonable for a racing track
                    if (isGPS) {
                        // Skip coordinates that are clearly invalid (0,0 or extreme values)
                        if (x === 0 && y === 0) continue;
                        if (Math.abs(x) < 0.001 || Math.abs(y) < 0.001) continue;

                        // If we have previous valid points, check for unreasonable jumps
                        if (points.length > 0) {
                            const lastPoint = points[points.length - 1];
                            const distanceKm = this.calculateDistance(lastPoint.y, lastPoint.x, y, x);

                            // Skip points that are more than 1km away from the last point
                            // (impossible for a car to travel that far in 1/60th of a second)
                            if (distanceKm > 1.0) {
                                if (i < 10) { // Debug first few invalid points
                                    console.log(`Skipping invalid GPS jump at sample ${i}: ${distanceKm.toFixed(3)}km from last point`);
                                    console.log(`  Previous: ${lastPoint.y.toFixed(6)}, ${lastPoint.x.toFixed(6)}`);
                                    console.log(`  Current: ${y.toFixed(6)}, ${x.toFixed(6)}`);
                                }
                                continue;
                            }
                        }
                    }

                    // Debug logging for first few samples
                    if (i < 5) {
                        console.log(`Sample ${i}: ${xVar.name}=${x.toFixed(6)}, ${yVar.name}=${y.toFixed(6)}, speed=${speed.toFixed(2)} mph, lap=${lap}`);
                        console.log(`  Raw values: ${xVar.name}=${this.readVarValue(sampleOffset, xVar)}, ${yVar.name}=${this.readVarValue(sampleOffset, yVar)}, speed=${this.readVarValue(sampleOffset, speedVar)}`);
                        console.log(`  Sample offset: ${sampleOffset}, Variable offsets: ${xVar.name}=${xVar.offset}, ${yVar.name}=${yVar.offset}, speed=${speedVar.offset}`);

                        // Show raw bytes at speed offset to debug
                        const speedOffset = sampleOffset + speedVar.offset;
                        if (speedOffset + 8 <= this.buffer.length) {
                            const rawBytes = Array.from(this.buffer.slice(speedOffset, speedOffset + 8))
                                .map(b => `0x${b.toString(16).padStart(2, '0')}`).join(' ');
                            console.log(`  Raw bytes at speed offset ${speedOffset}: ${rawBytes}`);
                        }
                    }

                    points.push({
                        x,
                        y,
                        timestamp: i / 60.0, // Assume 60Hz
                        speed: Math.max(0, speed),
                        throttle: Math.max(0, Math.min(100, throttle)),
                        brake: Math.max(0, Math.min(100, brake)),
                        steeringWheelAngle: Math.max(-180, Math.min(180, steeringWheelAngle)),
                        lapDistPct: Math.max(0, Math.min(1, lapDistPct)),
                        lapNumber: Math.max(1, lap)
                    });
                } catch (error) {
                    // Skip this sample
                    continue;
                }
            }

            console.log(`Extracted ${points.length} valid telemetry points`);

            if (points.length > 0) {
                const xValues = points.map(p => p.x);
                const yValues = points.map(p => p.y);
                const speedValues = points.map(p => p.speed);
                console.log(`Coordinate ranges: ${xVar.name}: ${Math.min(...xValues).toFixed(6)} to ${Math.max(...xValues).toFixed(6)}`);
                console.log(`${yVar.name}: ${Math.min(...yValues).toFixed(6)} to ${Math.max(...yValues).toFixed(6)}`);
                console.log(`Speed: ${Math.min(...speedValues).toFixed(1)} to ${Math.max(...speedValues).toFixed(1)} mph`);
                console.log(`Lap numbers found: ${[...new Set(points.map(p => p.lapNumber))].sort((a, b) => a - b)}`);

                // Check for GPS coordinate sanity
                const latRange = Math.max(...yValues) - Math.min(...yValues);
                const lonRange = Math.max(...xValues) - Math.min(...xValues);
                console.log(`GPS bounds check: lat range ${latRange.toFixed(6)}°, lon range ${lonRange.toFixed(6)}°`);

                if (latRange > 0.1 || lonRange > 0.1) {
                    console.warn(`⚠️  Warning: GPS coordinates span unusually large area - possible corruption detected`);
                }
            }

            return points;

        } catch (error) {
            console.error('Error extracting telemetry data:', error);
            return points;
        }
    }

    private readVarValue(sampleOffset: number, varHeader: VarHeader): number {
        const absoluteOffset = sampleOffset + varHeader.offset;

        if (absoluteOffset + 8 > this.buffer.length) {
            return 0;
        }

        try {
            switch (varHeader.type) {
                case 0: // char
                    return this.buffer.readInt8(absoluteOffset);
                case 1: // bool
                    return this.buffer.readUInt8(absoluteOffset);
                case 2: // int
                    return this.buffer.readInt32LE(absoluteOffset);
                case 3: // bitfield
                    return this.buffer.readUInt32LE(absoluteOffset);
                case 4: // float
                    return this.buffer.readFloatLE(absoluteOffset);
                case 5: // double
                    return this.buffer.readDoubleLE(absoluteOffset);
                default:
                    return this.buffer.readFloatLE(absoluteOffset);
            }
        } catch {
            return 0;
        }
    }

    private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
        // Haversine formula to calculate distance between two GPS coordinates
        const R = 6371; // Earth's radius in kilometers
        const dLat = this.toRadians(lat2 - lat1);
        const dLon = this.toRadians(lon2 - lon1);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c; // Distance in kilometers
    }

    private toRadians(degrees: number): number {
        return degrees * (Math.PI / 180);
    }

    private validateLapGPS(lapPoints: RacingLinePoint[]): boolean {
        if (lapPoints.length < 10) return false;

        // Check for reasonable geographic bounds
        const lats = lapPoints.map(p => p.y);
        const lons = lapPoints.map(p => p.x);

        const minLat = Math.min(...lats);
        const maxLat = Math.max(...lats);
        const minLon = Math.min(...lons);
        const maxLon = Math.max(...lons);

        // A racing track should fit within roughly 0.1 degree bounds (about 11km)
        const latRange = maxLat - minLat;
        const lonRange = maxLon - minLon;

        if (latRange > 0.1 || lonRange > 0.1) {
            console.log(`GPS validation failed: lat range ${latRange.toFixed(6)}, lon range ${lonRange.toFixed(6)}`);
            console.log(`  Bounds: lat ${minLat.toFixed(6)} to ${maxLat.toFixed(6)}, lon ${minLon.toFixed(6)} to ${maxLon.toFixed(6)}`);
            return false;
        }

        // Check for unreasonable jumps between consecutive points
        let suspiciousJumps = 0;
        for (let i = 1; i < lapPoints.length; i++) {
            const distance = this.calculateDistance(
                lapPoints[i - 1].y, lapPoints[i - 1].x,
                lapPoints[i].y, lapPoints[i].x
            );

            // More than 500m jump between consecutive points is suspicious
            if (distance > 0.5) {
                suspiciousJumps++;
                if (suspiciousJumps <= 3) { // Only log first few
                    console.log(`Suspicious GPS jump ${suspiciousJumps}: ${distance.toFixed(3)}km between consecutive points`);
                }
            }
        }

        // If more than 10% of points have suspicious jumps, reject the lap
        const suspiciousRatio = suspiciousJumps / lapPoints.length;
        if (suspiciousRatio > 0.1) {
            console.log(`GPS validation failed: ${suspiciousJumps}/${lapPoints.length} suspicious jumps (${(suspiciousRatio * 100).toFixed(1)}%)`);
            return false;
        }

        return true;
    }

    private groupDataIntoLaps(points: RacingLinePoint[]): { laps: LapData[], allPoints: RacingLinePoint[] } {
        if (points.length === 0) {
            return { laps: [], allPoints: [] };
        }

        // Sort points by timestamp to ensure chronological order
        points.sort((a, b) => a.timestamp - b.timestamp);

        // Detect lap boundaries using lapDistPct transitions
        const lapBoundaries: number[] = [];
        const lapDistThreshold = 0.1; // Threshold for detecting lap transitions

        for (let i = 1; i < points.length; i++) {
            const currentPoint = points[i];
            const previousPoint = points[i - 1];

            // Detect lap boundary: lapDistPct goes from high (>0.9) to low (<0.1)
            if (previousPoint.lapDistPct > 0.9 && currentPoint.lapDistPct < lapDistThreshold) {
                lapBoundaries.push(i);
                console.log(`Lap boundary detected at index ${i} (${currentPoint.timestamp.toFixed(1)}s): lapDistPct ${previousPoint.lapDistPct.toFixed(3)} → ${currentPoint.lapDistPct.toFixed(3)}`);
            }
        }

        // If no boundaries found via lapDistPct, fall back to lapNumber grouping
        if (lapBoundaries.length === 0) {
            console.log('No lapDistPct boundaries found, falling back to lapNumber grouping');
            return this.groupDataIntoLapsByNumber(points);
        }

        console.log(`Found ${lapBoundaries.length} lap boundaries using lapDistPct transitions`);

        // Create lap segments
        const laps: LapData[] = [];
        let startIndex = 0;

        // Handle first lap - it might be incomplete if telemetry started mid-lap
        if (lapBoundaries.length > 0) {
            const firstLapEnd = lapBoundaries[0];
            const firstLapPoints = points.slice(startIndex, firstLapEnd);

            // Only include first lap if it has reasonable data
            if (firstLapPoints.length >= 50) { // Minimum points for a reasonable lap
                // Additional validation for first lap to prevent GPS corruption
                const validFirstLap = this.validateLapGPS(firstLapPoints);
                if (validFirstLap) {
                    const firstLapData = this.createLapData(1, firstLapPoints);
                    if (firstLapData) {
                        laps.push(firstLapData);
                    }
                } else {
                    console.log(`Skipping first lap due to GPS corruption (${firstLapPoints.length} points)`);
                }
            } else {
                console.log(`Skipping incomplete first lap (${firstLapPoints.length} points)`);
            }
        }

        // Process remaining laps
        for (let i = 0; i < lapBoundaries.length - 1; i++) {
            const lapStart = lapBoundaries[i];
            const lapEnd = lapBoundaries[i + 1];
            const lapPoints = points.slice(lapStart, lapEnd);

            if (lapPoints.length >= 50) { // Minimum points for a reasonable lap
                const lapData = this.createLapData(i + 2, lapPoints); // Start from lap 2 since we handled lap 1 above
                if (lapData) {
                    laps.push(lapData);
                }
            }
        }

        // Handle last lap (from last boundary to end)
        if (lapBoundaries.length > 0) {
            const lastBoundary = lapBoundaries[lapBoundaries.length - 1];
            const lastLapPoints = points.slice(lastBoundary);

            if (lastLapPoints.length >= 50) {
                const lastLapData = this.createLapData(lapBoundaries.length + 1, lastLapPoints);
                if (lastLapData) {
                    laps.push(lastLapData);
                }
            }
        }

        console.log(`Grouped into ${laps.length} laps using lapDistPct boundaries:`, laps.map(l =>
            `Lap ${l.lapNumber}: ${l.points.length} points, ${l.lapTime.toFixed(1)}s, max speed: ${l.maxSpeed.toFixed(1)} mph`
        ));

        return { laps, allPoints: points };
    }

    private createLapData(lapNumber: number, lapPoints: RacingLinePoint[]): LapData | null {
        if (lapPoints.length < 5) return null;

        // Sort by timestamp
        lapPoints.sort((a, b) => a.timestamp - b.timestamp);

        // Calculate lap time
        const lapTime = lapPoints[lapPoints.length - 1].timestamp - lapPoints[0].timestamp;

        // Calculate speeds
        const speeds = lapPoints.map(p => p.speed).filter(s => s > 0);
        const maxSpeed = speeds.length > 0 ? Math.max(...speeds) : 0;
        const avgSpeed = speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0;

        return {
            lapNumber,
            lapTime,
            points: lapPoints,
            maxSpeed,
            avgSpeed
        };
    }

    private groupDataIntoLapsByNumber(points: RacingLinePoint[]): { laps: LapData[], allPoints: RacingLinePoint[] } {
        // Fallback method using lapNumber field
        const lapGroups = new Map<number, RacingLinePoint[]>();

        for (const point of points) {
            const lapNum = Math.max(1, Math.floor(point.lapNumber));
            if (!lapGroups.has(lapNum)) {
                lapGroups.set(lapNum, []);
            }
            lapGroups.get(lapNum)!.push(point);
        }

        const laps: LapData[] = [];

        for (const [lapNumber, lapPoints] of lapGroups) {
            const lapData = this.createLapData(lapNumber, lapPoints);
            if (lapData) {
                laps.push(lapData);
            }
        }

        // Sort laps by lap number
        laps.sort((a, b) => a.lapNumber - b.lapNumber);

        return { laps, allPoints: points };
    }


}

export function parseIBTFile(buffer: Buffer): { laps: LapData[], allPoints: RacingLinePoint[] } {
    try {
        console.log(`Parsing IBT buffer: ${buffer.length} bytes`);

        const parser = new SimplifiedIBTParser(buffer);
        return parser.parse();

    } catch (error) {
        console.error('Error parsing IBT file:', error);
        throw new Error(`Failed to parse IBT file: ${error instanceof Error ? error.message : String(error)}`);
    }
} 