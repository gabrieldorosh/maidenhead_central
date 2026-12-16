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
            aria-label={hasFavourited ? 'Remove from favourites' : 'Save to favourites'}
            aria-pressed={hasFavourited}
            className="
                relative
                hover:opacity-80
                transition
                cursor-pointer
            "
        >
            <AiOutlineHeart 
                size={28}
                className="
                    fill-white
                    absolute
                    -top-[2px]
                    -right-[2px]
                "
            />
            <AiFillHeart
                size={24}
                className={
                    hasFavourited ? 'fill-rose-500' : 'fill-neutral-500/70'
                }
            />
        </button>
    )
}

export default FavouriteButton;
