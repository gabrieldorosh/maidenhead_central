import {
    PiAirplaneTilt, PiCalendarBlank, PiChartBar, PiChartLineUp, PiEnvelopeSimple, PiHouse, PiSparkle, PiUsersThree,
} from "react-icons/pi";

import type { AccountNavIcon as IconName } from "@/app/libs/accountNav";

const ICONS: Record<IconName, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
    bookings: PiEnvelopeSimple,
    calendar: PiCalendarBlank,
    homes: PiHouse,
    cleaning: PiSparkle,
    earnings: PiChartBar,
    analytics: PiChartLineUp,
    team: PiUsersThree,
    trips: PiAirplaneTilt,
};

const AccountNavIcon: React.FC<{ icon: IconName; className?: string }> = ({ icon, className }) => {
    const Icon = ICONS[icon];
    return <Icon className={className} aria-hidden={true} />;
};

export default AccountNavIcon;
