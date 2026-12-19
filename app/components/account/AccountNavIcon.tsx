import {
    IoAirplaneOutline, IoCalendarOutline, IoHomeOutline, IoMailUnreadOutline, IoPeopleOutline, IoSparklesOutline, IoStatsChartOutline,
} from "react-icons/io5";

import type { AccountNavIcon as IconName } from "@/app/libs/accountNav";

const ICONS: Record<IconName, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
    bookings: IoMailUnreadOutline,
    calendar: IoCalendarOutline,
    homes: IoHomeOutline,
    cleaning: IoSparklesOutline,
    earnings: IoStatsChartOutline,
    team: IoPeopleOutline,
    trips: IoAirplaneOutline,
};

const AccountNavIcon: React.FC<{ icon: IconName; className?: string }> = ({ icon, className }) => {
    const Icon = ICONS[icon];
    return <Icon className={className} aria-hidden={true} />;
};

export default AccountNavIcon;
