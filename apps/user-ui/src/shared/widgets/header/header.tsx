'use client';
import { CartIcon } from '@/assets/svgs/cart-icon';
import { HeartIcon } from '@/assets/svgs/heart-icon';
import ProfileIcon from '@/assets/svgs/profie-icon';
import { MessageCircle, Search } from 'lucide-react';
import Link from 'next/link';
import React from 'react';
import HeaderBottom from './header-bottom';
import useBranding from '@/hooks/useBranding';
import useUser from '@/hooks/useUser';
import { useStore } from '@/store';
import axiosInstance from '@/utils/axiosInstance';
import { ChatUnreadBadge } from '@repo/components/chat/unread-badge';
import { NotificationBell } from '@repo/components/notifications/notification-center';

const Header = () => {
  const branding = useBranding();
  const { user, isLoading } = useUser();
  const wishListCount = useStore((state) => state.wishlist?.length ?? 0)
  const cartCount = useStore((state) => state.cart?.length ?? 0)
  return (
    <div className="w-full bg-white">
      {/* Top bar */}
      <div className="w-[92%] xl:w-[80%] py-4 m-auto flex flex-wrap gap-3 items-center justify-between">
        {/* Logo */}
        <div>
          <Link href={'/'}>
            {branding?.logo ? <img src={branding.logo} alt="Eshop" className="h-12 max-w-36 object-contain" /> : <span className="text-xl font-[500]">Eshop</span>}
          </Link>
        </div>

        {/* Search bar */}
        <form action="/products" role="search" className="order-last lg:order-none w-full lg:flex-1 min-w-0 relative">
          <input
            type="text"
            name="q" aria-label="Search products" maxLength={100} placeholder="Search for products..."
            className="w-full pl-4 pr-16 font-Poppins font-medium border-[2.5px] border-[#3489ff] outline-none h-[55px]"
          />
          <button type="submit" aria-label="Search" className="w-[60px] cursor-pointer flex items-center justify-center h-[55px] bg-[#3489ff] absolute top-0 right-0">
            <Search color="white" />
          </button>
        </form>

        {/* Profile + actions */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          {!isLoading && user ? (
            <>
              <Link href={'/profile'} className="flex items-center gap-2">
                <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                  <ProfileIcon />
                </div>
                <div> 
                  <span className="block font-medium text-sm">Hello,</span>
                  <span className="block max-w-24 truncate font-semibold text-sm">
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
                <span className="block max-w-24 truncate font-semibold text-sm">Sign In</span>
              </div>
            </Link>
          )}
          {user && (
            <Link
              href="/inbox"
              aria-label="Inbox"
              className="relative rounded-full p-2 text-slate-700 hover:bg-slate-100"
            >
              <MessageCircle size={23} />
              <ChatUnreadBadge role="user" api={axiosInstance} />
            </Link>
          )}
          {user && (
            <NotificationBell
              api={axiosInstance}
              role="user"
              className="rounded-full p-2 text-slate-700 hover:bg-slate-100"
            />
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
      </div>

      {/* Divider + bottom nav — outside the flex row */}
      <div className="border-b border-b-[#99999968]" />
      <HeaderBottom />
    </div>
  );
};

export default Header;
