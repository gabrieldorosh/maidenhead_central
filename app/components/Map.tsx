'use client';

import type { LatLngExpression } from 'leaflet';
import { Circle, MapContainer, TileLayer } from 'react-leaflet';

import 'leaflet/dist/leaflet.css';

interface MapProps {
    center: number[];
    zoom: number;
    radius: number; // the area is shown roughly, as a circle of this many metres
}

const Map: React.FC<MapProps> = ({ center, zoom, radius }) => (
    <MapContainer center={center as LatLngExpression} zoom={zoom} scrollWheelZoom={false} className='h-[35vh] rounded-lg'>
        <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <Circle
            center={center as LatLngExpression}
            radius={radius}
            interactive={false}
            pathOptions={{ color: '#0047ab', weight: 2, fillColor: '#0047ab', fillOpacity: 0.15 }}
        />
    </MapContainer>
);

export default Map;
