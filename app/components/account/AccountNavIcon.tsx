import {
    PiAirplaneTilt, PiCalendarBlank, PiChartBar, PiChartLineUp,
    PiEnvelopeSimple, PiHouse, PiQuestion, PiSparkle, PiUsersThree,
    PiAirplaneTiltBold, PiCalendarBlankBold, PiChartBarBold, PiChartLineUpBold,
    PiEnvelopeSimpleBold, PiHouseBold, PiQuestionBold, PiSparkleBold, PiUsersThreeBold,
} from "react-icons/pi";

import type { AccountNavIcon as IconName } from "@/app/libs/accountNav";

type Icon = React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;

// Regular, and bold for beside bold text
const ICONS: Record<IconName, [Icon, Icon]> = {
    bookings: [PiEnvelopeSimple, PiEnvelopeSimpleBold],
    calendar: [PiCalendarBlank, PiCalendarBlankBold],
    homes: [PiHouse, PiHouseBold],
    cleaning: [PiSparkle, PiSparkleBold],
    earnings: [PiChartBar, PiChartBarBold],
    analytics: [PiChartLineUp, PiChartLineUpBold],
    team: [PiUsersThree, PiUsersThreeBold],
    help: [PiQuestion, PiQuestionBold],
    trips: [PiAirplaneTilt, PiAirplaneTiltBold],
};

const AccountNavIcon: React.FC<{ icon: IconName; bold?: boolean; className?: string }> = ({ icon, bold, className }) => {
    const Icon = ICONS[icon][bold ? 1 : 0];
    return <Icon className={className} aria-hidden={true} />;
};

export default AccountNavIcon;
