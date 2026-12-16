'use client';

import L from 'leaflet';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';

// Fix for broken marker icons
import 'leaflet/dist/leaflet.css';
import { PiMapPinFill } from "react-icons/pi";
import { renderToString } from 'react-dom/server';

// Built once at module load rather than on every render (renderToString is costly).
const customIcon = L.divIcon({
    html: renderToString(<PiMapPinFill color="#1f5a66" size={40} />),
    className: '',
    iconSize: [24, 24],
    iconAnchor: [12, 24],
});

interface MapProps {
    center?: number[];
    zoomed?: boolean;
    zoom?: number;
}

const Map: React.FC<MapProps> = ({ 
    center, // No default so that zoom is not set if center is not provided
    zoomed = false,
    zoom,
}) => {
    return (
        <MapContainer
            center={center as L.LatLngExpression || [51.523, -0.724]}
            zoom={zoom ?? (zoomed ? 15 : center ? 4 : 2)}
            scrollWheelZoom={false}
            className='h-[35vh] rounded-lg'
        >
            <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />
            {center && (
                <Marker 
                    position={center as L.LatLngExpression}
                    icon={customIcon}
                    interactive={false}
                    keyboard={false}
                />    
            )}
        </MapContainer>
    );
}

export default Map;