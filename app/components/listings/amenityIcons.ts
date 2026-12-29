import { IconType } from 'react-icons';
import {
    PiBedBold, PiBellRingingBold, PiCarBold, PiCoffeeBold, PiCookingPotBold, PiDeskBold, PiFireBold, PiForkKnifeBold, PiHairDryerBold,
    PiPlantBold, PiTelevisionBold, PiTowelBold, PiTShirtBold, PiWashingMachineBold, PiWifiHighBold, PiWindBold,
} from 'react-icons/pi';

import { AmenityKey } from '@/app/libs/amenities';

export const AMENITY_ICONS: Record<AmenityKey, IconType> = {
    wifi: PiWifiHighBold,
    parking: PiCarBold,
    kitchen: PiCookingPotBold,
    'washing-machine': PiWashingMachineBold,
    dryer: PiWindBold,
    dishwasher: PiForkKnifeBold,
    'coffee-machine': PiCoffeeBold,
    tv: PiTelevisionBold,
    desk: PiDeskBold,
    garden: PiPlantBold,
    towels: PiTowelBold,
    iron: PiTShirtBold,
    'hair-dryer': PiHairDryerBold,
    'ground-floor-bedroom': PiBedBold,
    'smoke-alarm': PiFireBold,
    'carbon-monoxide-alarm': PiBellRingingBold,
};
