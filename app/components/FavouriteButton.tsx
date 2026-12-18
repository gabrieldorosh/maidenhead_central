'use client';

import { AiFillHeart, AiOutlineHeart } from "react-icons/ai";
import { SafeUser } from "../types";
import useFavourite from "../hooks/useFavourite";

interface FavouriteButtonProps {
  listingId: string;
  currentUser?: SafeUser | null;
}

const FavouriteButton: React.FC<FavouriteButtonProps> = ({ 
    listingId, 
    currentUser 
}) => {
    const { hasFavourited, toggleFavourite } = useFavourite({
        listingId,
        currentUser
    });

    return (
        <button
            type="button"
            onClick={toggleFavourite}
            aria-label={hasFavourited ? 'Remove from saved homes' : 'Save this home'}
            aria-pressed={hasFavourited}
            className="
                grid
                h-11
                w-11
                place-items-center
                rounded-full
                bg-white/95
                shadow-[0_6px_16px_-8px_rgba(0,30,80,0.5)]
                transition
                hover:scale-105
            "
        >
            {hasFavourited
                ? <AiFillHeart size={22} className="fill-rose-500" aria-hidden="true" />
                : <AiOutlineHeart size={22} className="fill-ink" aria-hidden="true" />}
        </button>
    )
}

export default FavouriteButton;
