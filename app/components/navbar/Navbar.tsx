'use client';

import { usePathname } from 'next/navigation';

import Container from '../Container'
import Logo from './Logo'
import Search from './Search'
import UserMenu from './UserMenu'

import { SafeUser } from '@/app/types'

interface NavbarProps {
    currentUser?: SafeUser | null
} 

const Navbar: React.FC<NavbarProps> = ({
    currentUser
}) => {
    const pathname = usePathname();
    const safePathname = pathname ?? '';
    const isListingsIndex = safePathname === '/listings';
    const isListingDetail = /^\/listings\/[^/]+$/.test(safePathname);
    const showSearchPill = isListingsIndex || isListingDetail;

    return (
        <nav className="fixed inset-x-0 top-0 z-30 border-b border-[#e2d9cb]/90 bg-[#f8f4ea]/85 backdrop-blur-xl">
            <div
                className="
                    py-3
                    md:py-4
                "
            >
                <Container>
                    <div
                        className={showSearchPill
                            ? `
                                grid
                                grid-cols-[auto_1fr_auto]
                                items-center
                                gap-4
                            `
                            : `
                                flex
                                flex-row
                                items-center
                                justify-between
                                gap-4
                            `}
                    >
                        <Logo />
                        {showSearchPill && (
                            <div className='hidden md:flex md:justify-center'>
                                <Search />
                            </div>
                        )}
                        <UserMenu currentUser={currentUser} />
                    </div>
                </Container>
            </div>
        </nav>
    )
}

export default Navbar