'use client';

import { CartIcon } from '@/assets/svgs/cart-icon';
import ProfileIcon from '@/assets/svgs/profie-icon';
import { navItems } from '@/configs/constants';
import useUser from '@/hooks/useUser';
import { useStore } from '@/store';
import { AlignLeft, HeartIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

const HeaderBottom = () => {
  const [isSticky, setIsSticky] = useState(false);
  const {user, isLoading} = useUser()
  const wishListCount = useStore((state) => state.wishlist?.length ?? 0)
  const cartCount = useStore((state) => state.cart?.length ?? 0)

  useEffect(() => {
    const handleScroll = () => {
      setIsSticky(window.scrollY > 100);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div
      className={`w-full transition-all duration-300 ${
        isSticky ? 'fixed top-0 left-0 z-[100] bg-white shadow-lg' : 'relative'
      }`}
    >
      <div
        className={`w-[92%] xl:w-[80%] m-auto flex flex-wrap lg:flex-nowrap items-center ${isSticky ? 'py-3' : 'py-0'}`}
      >
        <Link href="/products" className="flex w-full shrink-0 items-center justify-center gap-2 bg-[#3489ff] px-4 py-3 font-medium text-white lg:w-auto">
          <AlignLeft aria-hidden="true" />
          All Departments
        </Link>

        {/* Navigation Links */}
        <div className="flex min-w-0 flex-1 items-center overflow-x-auto whitespace-nowrap py-3">
          {navItems.map((i: NavItemsTypes, index: number) => (
            <Link className="px-3 xl:px-5 font-medium text-base xl:text-lg" href={i.href} key={index}>
              {i.title}
            </Link>
          ))}
        </div>

        <div className="hidden xl:block">
          {isSticky && (
                    <div className="flex items-center gap-5">
          {!isLoading && user ? (
            <>
              <Link href={'/profile'} className="flex items-center gap-2">
                <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                  <ProfileIcon />
                </div>
                <div> 
                  <span className="block font-medium text-sm">Hello,</span>
                  <span className="block font-semibold text-sm">
                    {user?.name?.split(" ")[0]}
                  </span>
                </div>
              </Link>
            </>
          ) : (
            <Link href={'/login'} className="flex items-center gap-2">
              <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                <ProfileIcon />
              </div>
              <div>
                <span className="block font-medium text-sm">Hello,</span>
                <span className="block font-semibold text-sm">Sign In</span>
              </div>
            </Link>
          )}
          <Link href={'/wishlist'} className="relative">
            <HeartIcon />
            <div className="w-5 h-5 border-2 border-white bg-red-500 rounded-full flex items-center justify-center absolute -top-2 -right-2">
              <span className="text-white font-medium text-[10px]">{wishListCount}</span>
            </div>
          </Link>

          <Link href={'/cart'} className="relative">
            <CartIcon />
            <div className="w-5 h-5 border-2 border-white bg-red-500 rounded-full flex items-center justify-center absolute -top-2 -right-2">
              <span className="text-white font-medium text-[10px]">{cartCount}</span>
            </div>
          </Link>
        </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HeaderBottom;
