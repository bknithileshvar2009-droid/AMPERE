import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Briefcase,
  Building2,
  Car,
  Check,
  Heart,
  Home,
  Hotel,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  PhoneCall,
  PhoneOff,
  Plus,
  Search,
  Send,
  Settings,
  ShoppingCart,
  Smartphone,
  Trash2,
  Users,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wallet,
  Newspaper,
  X,
} from 'lucide-react';
import {
  COMPANION_DEFS,
  formatInr,
  getRelationshipTier,
  GPS_DESTINATIONS,
  HOTEL_LISTINGS,
  HOUSE_PROPERTIES,
  JOBS_CATALOG,
  PHONE_CONTACTS,
  RESTAURANT_LISTINGS,
  SHOP_CATALOG_INR,
} from '../game/lifeSimData';
import { getSpeechSupport } from '../game/speech';
import {
  AppLanguage,
  GpsWaypoint,
  HudSnapshot,
  PhoneThemeId,
  ShoppingCategory,
  SmartphoneAppId,
  TeslaVariant,
} from '../game/types';

interface SmartphoneModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onSetLanguage: (lang: AppLanguage) => void;
  onSetVoiceEnabled: (enabled: boolean) => void;
  onSetNotificationsEnabled: (enabled: boolean) => void;
  onSetSoundVolume: (vol: number) => void;
  onSetPhoneTheme: (theme: PhoneThemeId) => void;
  onAddShoppingItem: (label: string, category: ShoppingCategory) => void;
  onToggleShoppingItem: (id: string) => void;
  onRemoveShoppingItem: (id: string) => void;
  onSendMessage: (contactId: string, text: string) => void;
  onMarkMessagesRead: (contactId?: string) => void;
  onStartCall: (contactId: string) => void;
  onAnswerCall: () => void;
  onRejectCall: () => void;
  onEndCall: () => void;
  onSetWaypoint: (wp: GpsWaypoint) => void;
  onClearWaypoint: () => void;
  onBuyOrNavigateHouse: (houseId: string) => void;
  onBookHotelRoom: (hotelId: string, roomId: string) => void;
  onOrderRoomService: (hotelId: string, dishId: string) => void;
  onCheckoutHotel: () => void;
  onOrderRestaurantFood: (restaurantId: string, dishId: string) => void;
  onInviteFriend: (contactId: string) => void;
  onPayFines: () => void;
  onStartJob: (jobId: string) => void;
  onCancelJob: () => void;
  onSetCompanion: (companionId: string | null) => void;
  onGiveCompanionGift: (itemId: string) => void;
  onInviteCompanionDate: (venue: 'spice' | 'marina_grand' | 'srirangam' | 'beach') => void;
  onBuyCatalogItem: (itemId: string) => void;
  onCallTowTruck: () => void;
  onRepairFlatTire: () => void;
  onDeliverEmergencyFuel: () => void;
  onSwitchVehicle: (vehicleId: string) => void;
  onSetTeslaVariant: (variant: TeslaVariant) => void;
  onOpenGarage: () => void;
}

const SHOP_CATEGORIES: ShoppingCategory[] = [
  'Groceries',
  'Flowers',
  'Fuel & Car',
  'Sweets',
  'Other',
];

const THEME_WALLPAPERS: Record<PhoneThemeId, { bg: string; accent: string; label: string }> = {
  midnight: {
    bg: 'linear-gradient(160deg, #0b192c 0%, #162a45 55%, #0a111c 100%)',
    accent: '#38bdf8',
    label: 'Midnight',
  },
  obsidian: {
    bg: 'linear-gradient(160deg, #101116 0%, #1e212a 55%, #090a0d 100%)',
    accent: '#a78bfa',
    label: 'Obsidian',
  },
  sunrise: {
    bg: 'linear-gradient(160deg, #2b1218 0%, #4d2219 52%, #141016 100%)',
    accent: '#f59e0b',
    label: 'Sunrise',
  },
};

function formatClock(timeOfDay: number): string {
  const h = Math.floor(timeOfDay) % 24;
  const m = Math.floor((timeOfDay % 1) * 60);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

function formatCallDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function SmartphoneModal({
  hud,
  onClose,
  onSetLanguage,
  onSetVoiceEnabled,
  onSetNotificationsEnabled,
  onSetSoundVolume,
  onSetPhoneTheme,
  onAddShoppingItem,
  onToggleShoppingItem,
  onRemoveShoppingItem,
  onSendMessage,
  onMarkMessagesRead,
  onStartCall,
  onAnswerCall,
  onRejectCall,
  onEndCall,
  onSetWaypoint,
  onClearWaypoint,
  onBuyOrNavigateHouse,
  onBookHotelRoom,
  onOrderRoomService,
  onCheckoutHotel,
  onOrderRestaurantFood,
  onInviteFriend,
  onPayFines,
  onStartJob,
  onCancelJob,
  onSetCompanion,
  onGiveCompanionGift,
  onInviteCompanionDate,
  onBuyCatalogItem,
  onCallTowTruck,
  onRepairFlatTire,
  onDeliverEmergencyFuel,
  onSwitchVehicle,
  onSetTeslaVariant,
  onOpenGarage,
}: SmartphoneModalProps) {
  const [locked, setLocked] = useState(true);
  const [activeApp, setActiveApp] = useState<SmartphoneAppId>('home');
  const [showNotifs, setShowNotifs] = useState(false);
  const [mapQuery, setMapQuery] = useState('');
  const [activeChatId, setActiveChatId] = useState<string>('amma_family');
  const [msgDraft, setMsgDraft] = useState('');
  const [shopDraft, setShopDraft] = useState('');
  const [shopCat, setShopCat] = useState<ShoppingCategory>('Groceries');

  const speechInfo = useMemo(() => getSpeechSupport(), [hud.language, hud.voiceEnabled]);
  const themeStyle = THEME_WALLPAPERS[hud.phoneTheme] ?? THEME_WALLPAPERS.midnight;
  const ta = hud.language === 'ta';

  const combinedContacts = useMemo(() => {
    const base = PHONE_CONTACTS.map((c) => ({
      id: c.id,
      name: c.name,
      tamilName: c.tamilName,
      roleLabel: c.roleLabel,
      phoneNumber: c.phoneNumber,
      district: c.district,
      category: c.category,
      isFriend: c.category === 'friend',
    }));
    const extras = hud.savedContacts
      .filter((s) => !base.some((b) => b.id === s.id))
      .map((s) => ({
        id: s.id,
        name: s.name,
        tamilName: s.tamilName ?? s.name,
        roleLabel: s.roleLabel,
        phoneNumber: s.phoneNumber,
        district: s.district,
        category: 'saved' as const,
        isFriend: false,
      }));
    return [...base, ...extras];
  }, [hud.savedContacts]);

  const filteredDestinations = useMemo(() => {
    const q = mapQuery.trim().toLowerCase();
    const list = GPS_DESTINATIONS.filter((d) => {
      if (!q) return true;
      return (
        d.label.toLowerCase().includes(q) ||
        d.tamilLabel.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    });
    return list.map((d) => ({
      ...d,
      distM: Math.round(Math.hypot(hud.playerX - d.x, hud.playerZ - d.z)),
    }));
  }, [mapQuery, hud.playerX, hud.playerZ]);

  const notifications = useMemo(() => {
    const items: Array<{ id: string; title: string; detail: string; tone: string }> = [];
    if (hud.unreadMessages > 0) {
      items.push({
        id: 'unread',
        title: `${hud.unreadMessages} Unread Message${hud.unreadMessages > 1 ? 's' : ''}`,
        detail: 'Open Messages app to read conversations.',
        tone: '#38bdf8',
      });
    }
    if (hud.police.totalFines > 0) {
      items.push({
        id: 'fines',
        title: `Traffic Fine Due: ${formatInr(hud.police.totalFines)}`,
        detail: 'Pay anytime from Horizon Bank or Settings.',
        tone: '#f87171',
      });
    }
    if (hud.activeMeetup && hud.activeMeetup.phase !== 'done') {
      items.push({
        id: 'meetup',
        title: `Outing with ${hud.activeMeetup.friendName}`,
        detail: hud.activeMeetup.destinationName,
        tone: '#34d399',
      });
    }
    const pendingOrder = hud.restaurantOrders.find((o) => o.status !== 'Delivered');
    if (pendingOrder) {
      items.push({
        id: 'order',
        title: `Order: ${pendingOrder.status}`,
        detail: `${pendingOrder.restaurantName} · ${pendingOrder.itemsSummary}`,
        tone: '#f59e0b',
      });
    }
    if (items.length === 0) {
      items.push({
        id: 'clear',
        title: 'All Caught Up',
        detail: 'No new alerts from AMPERE City.',
        tone: '#94a3b8',
      });
    }
    return items;
  }, [hud.unreadMessages, hud.police.totalFines, hud.activeMeetup, hud.restaurantOrders]);

  const currentViewApp: SmartphoneAppId = hud.activeCall ? 'calls' : activeApp;

  const openApp = (app: SmartphoneAppId) => {
    setLocked(false);
    setShowNotifs(false);
    setActiveApp(app);
    if (app === 'messages') {
      onMarkMessagesRead(activeChatId);
    }
  };

  const apps: Array<{
    id: SmartphoneAppId;
    label: string;
    tamilLabel: string;
    icon: typeof MapPin;
    color: string;
    badge?: number;
  }> = [
    { id: 'gps', label: 'Map', tamilLabel: 'வரைபடம்', icon: MapPin, color: '#0ea5e9' },
    { id: 'garage', label: 'Cars', tamilLabel: 'கார்கள்', icon: Car, color: '#06b6d4' },
    { id: 'contacts', label: 'Contacts', tamilLabel: 'தொடர்புகள்', icon: Users, color: '#6366f1' },
    { id: 'calls', label: 'Calls', tamilLabel: 'அழைப்புகள்', icon: Phone, color: '#10b981' },
    {
      id: 'messages',
      label: 'Messages',
      tamilLabel: 'செய்திகள்',
      icon: MessageSquare,
      color: '#3b82f6',
      badge: hud.unreadMessages,
    },
    { id: 'house', label: 'House', tamilLabel: 'வீடு', icon: Home, color: '#f59e0b' },
    { id: 'shopping', label: 'Shopping', tamilLabel: 'பட்டியல்', icon: ShoppingCart, color: '#ec4899' },
    { id: 'hotels', label: 'Hotels', tamilLabel: 'விடுதி', icon: Hotel, color: '#8b5cf6' },
    { id: 'restaurants', label: 'Food', tamilLabel: 'உணவகம்', icon: UtensilsCrossed, color: '#ea580c' },
    { id: 'jobs', label: 'Jobs', tamilLabel: 'வேலை', icon: Briefcase, color: '#14b8a6' },
    { id: 'companion', label: 'Companion', tamilLabel: 'துணை', icon: Heart, color: '#f43f5e' },
    { id: 'news', label: 'News', tamilLabel: 'செய்தி', icon: Newspaper, color: '#f97316', badge: hud.activeNews.length > 0 ? Math.min(9, hud.activeNews.length) : undefined },
    { id: 'bank', label: 'UPI Bank', tamilLabel: 'வங்கி', icon: Wallet, color: '#22c55e' },
    { id: 'settings', label: 'Settings', tamilLabel: 'அமைப்பு', icon: Settings, color: '#64748b' },
  ];

  const threadMessages = hud.phoneMessages.filter((m) => m.contactId === activeChatId);
  const activeContactObj = combinedContacts.find((c) => c.id === activeChatId) ?? combinedContacts[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end p-3 sm:p-6 pointer-events-auto"
      style={{ backgroundColor: 'rgba(4, 7, 13, 0.52)' }}
      onClick={onClose}
    >
      <div
        className="relative flex flex-col w-[min(368px,92vw)] h-[min(560px,90vh)] rounded-[28px] border-2 border-white/20 overflow-hidden shadow-2xl"
        style={{ background: themeStyle.bg }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Phone Status Bar */}
        <div
          className="flex items-center justify-between px-4 py-2 text-[11px] font-medium text-slate-100 shrink-0 border-b border-white/10"
          style={{ backgroundColor: 'rgba(5, 8, 14, 0.62)' }}
        >
          <div className="flex items-center gap-2">
            <span className="font-display tracking-wider font-semibold">AMPERE</span>
            <span className="tabular-nums text-slate-300">{formatClock(hud.timeOfDay)}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNotifs((v) => !v)}
              className="relative p-1 rounded hover:bg-white/10 cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-3.5 h-3.5" />
              {notifications.length > 0 && hud.unreadMessages > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 absolute top-0.5 right-0.5" />
              )}
            </button>
            <span className="tabular-nums text-emerald-300">{hud.battery}%</span>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded hover:bg-white/15 cursor-pointer"
              aria-label="Close smartphone"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Notification Drawer Overlay */}
        {showNotifs && (
          <div
            className="absolute top-9 left-2 right-2 z-20 rounded-2xl border border-white/15 p-3 space-y-2 max-h-64 overflow-y-auto"
            style={{ backgroundColor: 'rgba(8, 12, 22, 0.96)' }}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-200 pb-1 border-b border-white/10">
              <span>{ta ? 'அறிவிப்புகள்' : 'Notifications'}</span>
              <button
                type="button"
                onClick={() => setShowNotifs(false)}
                className="text-sky-300 cursor-pointer"
              >
                {ta ? 'மூடு' : 'Close'}
              </button>
            </div>
            {notifications.map((n) => (
              <div
                key={n.id}
                className="p-2 rounded-xl border border-white/10 text-left"
                style={{ backgroundColor: 'rgba(20, 26, 40, 0.85)' }}
              >
                <div className="text-xs font-semibold" style={{ color: n.tone }}>
                  {n.title}
                </div>
                <div className="text-[10px] text-slate-300 mt-0.5">{n.detail}</div>
              </div>
            ))}
          </div>
        )}

        {/* Lock Screen */}
        {locked && !hud.activeCall ? (
          <div className="flex-1 flex flex-col items-center justify-between py-10 px-6 text-center">
            <div>
              <div className="text-[11px] tracking-[0.26em] uppercase text-sky-300/80 mb-2">
                AMPERE OS
              </div>
              <div className="font-display text-5xl font-bold text-white tabular-nums tracking-tight">
                {formatClock(hud.timeOfDay)}
              </div>
              <div className="text-xs text-slate-300 mt-2">
                {hud.districtName} · {hud.credits} CR
              </div>
            </div>

            <div className="w-full space-y-2">
              {notifications.slice(0, 2).map((n) => (
                <div
                  key={n.id}
                  className="p-2.5 rounded-xl border border-white/15 text-left"
                  style={{ backgroundColor: 'rgba(8, 13, 24, 0.78)' }}
                >
                  <div className="text-xs font-semibold" style={{ color: n.tone }}>
                    {n.title}
                  </div>
                  <div className="text-[10px] text-slate-300 truncate">{n.detail}</div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setLocked(false)}
              className="flex items-center gap-2 px-7 py-3 rounded-2xl text-slate-950 font-display text-sm font-bold tracking-wider cursor-pointer"
              style={{ backgroundColor: themeStyle.accent }}
            >
              <Smartphone className="w-4 h-4" />
              <span>{ta ? 'திற' : 'UNLOCK'}</span>
            </button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0">
            {/* App Sub-Header when inside an app */}
            {currentViewApp !== 'home' && (
              <div
                className="flex items-center justify-between px-3 py-2 border-b border-white/10 shrink-0"
                style={{ backgroundColor: 'rgba(8, 12, 22, 0.72)' }}
              >
                <button
                  type="button"
                  onClick={() => setActiveApp('home')}
                  className="flex items-center gap-1 text-xs text-sky-300 hover:text-sky-200 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{ta ? 'முகப்பு' : 'Home'}</span>
                </button>
                <span className="text-xs font-semibold text-white uppercase tracking-wider">
                  {apps.find((a) => a.id === currentViewApp)?.[ta ? 'tamilLabel' : 'label'] ??
                    currentViewApp}
                </span>
                <span className="text-[10px] tabular-nums text-amber-300">{hud.credits} CR</span>
              </div>
            )}

            {/* Body Content */}
            <div className="flex-1 overflow-y-auto p-3">
              {/* HOME */}
              {currentViewApp === 'home' && (
                <div className="h-full flex flex-col justify-between gap-3">
                  <div
                    className="p-3 rounded-2xl border border-white/15 flex items-center justify-between"
                    style={{ backgroundColor: 'rgba(8, 13, 24, 0.72)' }}
                  >
                    <div>
                      <div className="text-[10px] text-slate-400">
                        {ta ? 'இருப்பிடம்' : 'Current District'}
                      </div>
                      <div className="text-xs font-semibold text-white">{hud.districtName}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400">
                        {ta ? 'இருப்பு' : 'Balance'}
                      </div>
                      <div className="text-xs font-bold text-amber-300 tabular-nums">
                        {hud.credits} CR
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {apps.map((app) => {
                      const Icon = app.icon;
                      return (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => openApp(app.id)}
                          className="relative flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl border border-white/12 hover:bg-white/10 transition-colors cursor-pointer"
                          style={{ backgroundColor: 'rgba(8, 14, 24, 0.68)' }}
                        >
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
                            style={{ backgroundColor: app.color }}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <span className="text-[10px] font-medium text-slate-100 leading-tight text-center">
                            {ta ? app.tamilLabel : app.label}
                          </span>
                          {app.badge && app.badge > 0 ? (
                            <span className="absolute top-1.5 right-2 px-1.5 rounded-full bg-rose-500 text-[9px] font-bold text-white tabular-nums">
                              {app.badge}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>

                  {hud.activeWaypoint && (
                    <div
                      className="flex items-center justify-between px-3 py-2 rounded-xl border border-amber-400/45"
                      style={{ backgroundColor: 'rgba(42, 26, 8, 0.85)' }}
                    >
                      <div className="text-left min-w-0">
                        <div className="text-[10px] text-amber-300 font-semibold">GPS ACTIVE</div>
                        <div className="text-xs text-white truncate">{hud.activeWaypoint.label}</div>
                      </div>
                      <button
                        type="button"
                        onClick={onClearWaypoint}
                        className="text-[10px] px-2 py-1 rounded-lg bg-white/10 text-slate-200 cursor-pointer shrink-0"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* GPS MAP */}
              {currentViewApp === 'gps' && (
                <div className="space-y-2.5">
                  <div
                    className="flex items-center gap-2 px-2.5 py-2 rounded-xl border border-white/15"
                    style={{ backgroundColor: 'rgba(6, 10, 18, 0.88)' }}
                  >
                    <Search className="w-3.5 h-3.5 text-slate-400" />
                    <input
                      value={mapQuery}
                      onChange={(e) => setMapQuery(e.target.value)}
                      placeholder={ta ? 'இடத்தைத் தேடுக...' : 'Search places, temples, hotels...'}
                      className="flex-1 bg-transparent text-xs text-white placeholder-slate-400 outline-none"
                    />
                  </div>
                  {hud.recentDestinations.length > 0 && !mapQuery && (
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                        Recent
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {hud.recentDestinations.slice(0, 3).map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => onSetWaypoint(d)}
                            className="px-2 py-1 rounded-lg border border-white/15 bg-white/5 text-[10px] text-sky-200 cursor-pointer"
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    {filteredDestinations.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          onSetWaypoint({
                            id: d.id,
                            label: d.label,
                            tamilLabel: d.tamilLabel,
                            x: d.x,
                            z: d.z,
                            category: d.category,
                          })
                        }
                        className="w-full flex items-center justify-between p-2.5 rounded-xl border border-white/10 hover:border-sky-400/50 text-left cursor-pointer"
                        style={{ backgroundColor: 'rgba(8, 13, 24, 0.82)' }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {ta ? d.tamilLabel : d.label}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {d.category} · {d.distM}m away
                          </div>
                        </div>
                        <Navigation className="w-4 h-4 text-amber-300 shrink-0 ml-2" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* CONTACTS */}
              {currentViewApp === 'contacts' && (
                <div className="space-y-2">
                  {combinedContacts.map((c) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-xl border border-white/12 flex items-center justify-between gap-2"
                      style={{ backgroundColor: 'rgba(8, 13, 24, 0.82)' }}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {ta ? c.tamilName : c.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {c.roleLabel} · {c.phoneNumber}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onStartCall(c.id)}
                          className="p-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 cursor-pointer"
                          title="Call"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveChatId(c.id);
                            setActiveApp('messages');
                            onMarkMessagesRead(c.id);
                          }}
                          className="p-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-300 cursor-pointer"
                          title="Message"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                        {c.isFriend && (
                          <button
                            type="button"
                            onClick={() => onInviteFriend(c.id)}
                            className="px-1.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-[9px] font-semibold text-amber-200 cursor-pointer"
                          >
                            Meet
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* CALLS */}
              {currentViewApp === 'calls' && (
                <div className="h-full flex flex-col justify-between py-4 text-center">
                  {hud.activeCall ? (
                    <>
                      <div className="space-y-1.5">
                        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
                          <PhoneCall className="w-7 h-7 text-emerald-300" />
                        </div>
                        <div className="text-base font-bold text-white">
                          {ta ? hud.activeCall.tamilName : hud.activeCall.name}
                        </div>
                        <div className="text-xs text-slate-300">{hud.activeCall.roleLabel}</div>
                        <div className="font-display text-xs text-emerald-300 tabular-nums">
                          {hud.activeCall.status === 'ringing'
                            ? 'Incoming Call...'
                            : `Connected · ${formatCallDuration(hud.activeCall.durationSec)}`}
                        </div>
                      </div>
                      <div
                        className="p-3 rounded-xl border border-white/15 text-xs text-slate-100 leading-relaxed text-left"
                        style={{ backgroundColor: 'rgba(8, 13, 24, 0.85)' }}
                      >
                        <div className="text-amber-200 mb-1">{hud.activeCall.lineTa}</div>
                        <div className="text-slate-300">{hud.activeCall.lineEn}</div>
                      </div>
                      <div className="flex items-center justify-center gap-4">
                        {hud.activeCall.status === 'ringing' ? (
                          <>
                            <button
                              type="button"
                              onClick={onAnswerCall}
                              className="px-5 py-2.5 rounded-full bg-emerald-500 text-slate-950 font-semibold text-xs cursor-pointer"
                            >
                              Answer
                            </button>
                            <button
                              type="button"
                              onClick={onRejectCall}
                              className="px-5 py-2.5 rounded-full bg-rose-500 text-white font-semibold text-xs cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={onEndCall}
                            className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-rose-500 text-white font-semibold text-xs cursor-pointer"
                          >
                            <PhoneOff className="w-4 h-4" />
                            <span>End Call</span>
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2 text-left">
                      <div className="text-xs text-slate-300 mb-2">
                        Quick Dial Emergency &amp; Contacts:
                      </div>
                      {combinedContacts.slice(0, 6).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => onStartCall(c.id)}
                          className="w-full flex items-center justify-between p-2.5 rounded-xl border border-white/12 hover:bg-white/10 cursor-pointer"
                          style={{ backgroundColor: 'rgba(8, 13, 24, 0.82)' }}
                        >
                          <div>
                            <div className="text-xs font-semibold text-white">
                              {ta ? c.tamilName : c.name}
                            </div>
                            <div className="text-[10px] text-slate-400">{c.phoneNumber}</div>
                          </div>
                          <PhoneCall className="w-4 h-4 text-emerald-300" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* MESSAGES */}
              {currentViewApp === 'messages' && (
                <div className="h-full flex flex-col gap-2">
                  <div className="flex gap-1.5 overflow-x-auto pb-1 shrink-0">
                    {combinedContacts.slice(0, 5).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setActiveChatId(c.id);
                          onMarkMessagesRead(c.id);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold whitespace-nowrap border cursor-pointer ${
                          activeChatId === c.id
                            ? 'bg-sky-500/25 border-sky-400 text-white'
                            : 'bg-white/5 border-white/10 text-slate-300'
                        }`}
                      >
                        {c.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                  <div
                    className="flex-1 overflow-y-auto p-2.5 rounded-xl border border-white/10 space-y-2"
                    style={{ backgroundColor: 'rgba(6, 10, 18, 0.8)' }}
                  >
                    <div className="text-[10px] text-center text-slate-400 pb-1 border-b border-white/5">
                      {activeContactObj?.name}
                    </div>
                    {threadMessages.length === 0 ? (
                      <p className="text-[11px] text-slate-400 text-center py-6">
                        No messages yet. Say Vanakkam!
                      </p>
                    ) : (
                      threadMessages.map((m) => (
                        <div
                          key={m.id}
                          className={`max-w-[85%] px-2.5 py-1.5 rounded-xl text-[11px] ${
                            m.sender === 'player'
                              ? 'ml-auto bg-sky-600/85 text-white'
                              : 'mr-auto bg-slate-800 text-slate-100 border border-white/10'
                          }`}
                        >
                          {ta ? m.textTa : m.textEn}
                        </div>
                      ))
                    )}
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <input
                      value={msgDraft}
                      onChange={(e) => setMsgDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && msgDraft.trim()) {
                          onSendMessage(activeChatId, msgDraft);
                          setMsgDraft('');
                        }
                      }}
                      placeholder={ta ? 'வணக்கம்...' : 'Type a message...'}
                      className="flex-1 px-2.5 py-2 rounded-xl border border-white/15 bg-black/40 text-xs text-white placeholder-slate-400 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (msgDraft.trim()) {
                          onSendMessage(activeChatId, msgDraft);
                          setMsgDraft('');
                        }
                      }}
                      className="px-3 rounded-xl bg-sky-500 text-slate-950 font-semibold cursor-pointer"
                      aria-label="Send"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* HOUSE */}
              {currentViewApp === 'house' && (
                <div className="space-y-2.5">
                  {HOUSE_PROPERTIES.map((h) => {
                    const owned = hud.ownedHomes.includes(h.id);
                    return (
                      <div
                        key={h.id}
                        className="p-3 rounded-xl border border-white/12 space-y-1.5 text-left"
                        style={{ backgroundColor: 'rgba(8, 13, 24, 0.85)' }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-white">
                              {ta ? h.tamilName : h.name}
                            </div>
                            <div className="text-[10px] text-slate-400">{h.address}</div>
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                              owned
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {owned ? 'Owned' : formatInr(h.priceCr)}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {h.amenities.map((am) => (
                            <span
                              key={am}
                              className="text-[9px] px-1.5 py-0.5 rounded bg-white/5 text-slate-300"
                            >
                              {am}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => onBuyOrNavigateHouse(h.id)}
                          className="w-full mt-1 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/50 text-xs font-semibold text-sky-100 hover:bg-sky-500/30 cursor-pointer"
                        >
                          {owned ? 'Navigate Home' : `Buy & Navigate (${formatInr(h.priceCr)})`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* SHOPPING LIST */}
              {currentViewApp === 'shopping' && (
                <div className="space-y-2.5">
                  <div className="space-y-1.5">
                    <div className="flex gap-1.5">
                      <input
                        value={shopDraft}
                        onChange={(e) => setShopDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && shopDraft.trim()) {
                            onAddShoppingItem(shopDraft, shopCat);
                            setShopDraft('');
                          }
                        }}
                        placeholder={ta ? 'பொருள் சேர்க்க...' : 'Add item...'}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-white/15 bg-black/40 text-xs text-white placeholder-slate-400 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (shopDraft.trim()) {
                            onAddShoppingItem(shopDraft, shopCat);
                            setShopDraft('');
                          }
                        }}
                        className="px-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                        aria-label="Add shopping item"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {SHOP_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setShopCat(cat)}
                          className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer ${
                            shopCat === cat
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-white/10 text-slate-400'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {hud.shoppingList.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-xl border border-white/10"
                        style={{ backgroundColor: 'rgba(8, 13, 24, 0.8)' }}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleShoppingItem(it.id)}
                          className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                              it.done
                                ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                                : 'border-white/30'
                            }`}
                          >
                            {it.done && <Check className="w-3 h-3" />}
                          </div>
                          <div className="min-w-0">
                            <div
                              className={`text-xs truncate ${
                                it.done ? 'line-through text-slate-500' : 'text-white'
                              }`}
                            >
                              {it.label}
                            </div>
                            <div className="text-[9px] text-slate-400">{it.category}</div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveShoppingItem(it.id)}
                          className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Quick INR Shop Catalog (buy real items into Inventory bag!) */}
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-amber-300">
                      <span>{ta ? 'பொருள் கடை (₹)' : 'City Store Catalog (₹)'}</span>
                      <span className="tabular-nums text-emerald-300">
                        Wallet {formatInr(hud.credits)}
                      </span>
                    </div>
                    {SHOP_CATALOG_INR.map((item) => {
                      const ownedQty = hud.inventory.find((x) => x.id === item.id)?.qty ?? 0;
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between p-2 rounded-xl border border-white/10"
                          style={{ backgroundColor: 'rgba(10, 15, 28, 0.85)' }}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="text-[11px] font-semibold text-white truncate">
                              {ta ? item.tamilName : item.name}
                            </div>
                            <div className="text-[9px] text-slate-400">
                              {item.category} · Bond +{item.relBonus}
                              {ownedQty > 0 ? ` · Bag ×${ownedQty}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onBuyCatalogItem(item.id)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[10px] font-bold shrink-0 cursor-pointer"
                          >
                            {formatInr(item.priceInr)}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* HOTELS */}
              {currentViewApp === 'hotels' && (
                <div className="space-y-3">
                  {hud.hotelBooking && (
                    <div
                      className="p-2.5 rounded-xl border border-emerald-400/45 space-y-1.5"
                      style={{ backgroundColor: 'rgba(8, 38, 28, 0.88)' }}
                    >
                      <div className="text-xs font-semibold text-emerald-200">
                        Checked in: {hud.hotelBooking.hotelName}
                      </div>
                      <div className="text-[10px] text-slate-200">
                        {hud.hotelBooking.roomName} · {formatInr(hud.hotelBooking.ratePerNight)}/night
                      </div>
                      <button
                        type="button"
                        onClick={onCheckoutHotel}
                        className="px-3 py-1 rounded-lg bg-white/10 text-[10px] font-semibold text-white cursor-pointer"
                      >
                        Check Out
                      </button>
                    </div>
                  )}
                  {HOTEL_LISTINGS.map((h) => (
                    <div
                      key={h.id}
                      className="p-3 rounded-xl border border-white/12 space-y-2 text-left"
                      style={{ backgroundColor: 'rgba(8, 13, 24, 0.85)' }}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-white">
                            {ta ? h.tamilName : h.name}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {h.district} · {h.rating}
                          </div>
                        </div>
                        <Building2 className="w-4 h-4 text-violet-300" />
                      </div>
                      {h.rooms.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between p-2 rounded-lg bg-white/5"
                        >
                          <div>
                            <div className="text-[11px] font-semibold text-white">
                              {ta ? r.tamilName : r.name}
                            </div>
                            <div className="text-[9px] text-slate-400">{r.capacity}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onBookHotelRoom(h.id, r.id)}
                            className="px-2.5 py-1 rounded-lg bg-violet-500 text-white text-[10px] font-semibold cursor-pointer shrink-0"
                          >
                            {formatInr(r.ratePerNight)}
                          </button>
                        </div>
                      ))}
                      <div className="pt-1 border-t border-white/10 space-y-1">
                        <div className="text-[10px] text-slate-400">Room Service</div>
                        <div className="flex flex-wrap gap-1">
                          {h.roomServiceMenu.map((d) => (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => onOrderRoomService(h.id, d.id)}
                              className="px-2 py-1 rounded bg-white/10 text-[9px] text-amber-200 cursor-pointer"
                            >
                              {d.name} ({formatInr(d.priceCr)})
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* RESTAURANTS */}
              {currentViewApp === 'restaurants' && (
                <div className="space-y-3">
                  {hud.restaurantOrders.length > 0 && (
                    <div
                      className="p-2.5 rounded-xl border border-amber-400/40 space-y-1.5"
                      style={{ backgroundColor: 'rgba(38, 22, 8, 0.85)' }}
                    >
                      <div className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold">
                        Live Orders
                      </div>
                      {hud.restaurantOrders.slice(0, 3).map((o) => (
                        <div key={o.id} className="flex items-center justify-between text-[10px]">
                          <span className="text-white truncate">{o.itemsSummary}</span>
                          <span className="text-emerald-300 font-semibold shrink-0 ml-2">
                            {o.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {RESTAURANT_LISTINGS.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-xl border border-white/12 space-y-1.5 text-left"
                      style={{ backgroundColor: 'rgba(8, 13, 24, 0.85)' }}
                    >
                      <div className="text-xs font-bold text-white">
                        {ta ? r.tamilName : r.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {r.cuisine} · {r.district}
                      </div>
                      <div className="space-y-1 pt-1">
                        {r.dishes.map((d) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between p-1.5 rounded-lg bg-white/5"
                          >
                            <div className="text-[11px] text-slate-100">
                              {ta ? d.tamilName : d.name}
                            </div>
                            <button
                              type="button"
                              onClick={() => onOrderRestaurantFood(r.id, d.id)}
                              className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[10px] font-bold cursor-pointer"
                            >
                              {formatInr(d.priceCr)}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* SETTINGS */}
              {currentViewApp === 'settings' && (
                <div className="space-y-3 text-left">
                  <div
                    className="p-3 rounded-xl border border-white/12 space-y-2"
                    style={{ backgroundColor: 'rgba(8, 13, 24, 0.85)' }}
                  >
                    <div className="text-xs font-semibold text-white">Language / மொழி</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(['en', 'ta'] as AppLanguage[]).map((lng) => (
                        <button
                          key={lng}
                          type="button"
                          onClick={() => onSetLanguage(lng)}
                          className={`py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            hud.language === lng
                              ? 'border-sky-400 bg-sky-500/25 text-white'
                              : 'border-white/15 text-slate-300'
                          }`}
                        >
                          {lng === 'en' ? 'English' : 'தமிழ் (Tamil)'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    className="p-3 rounded-xl border border-white/12 space-y-2"
                    style={{ backgroundColor: 'rgba(8, 13, 24, 0.85)' }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">Voice Dialogue</span>
                      <button
                        type="button"
                        onClick={() => onSetVoiceEnabled(!hud.voiceEnabled)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                          hud.voiceEnabled
                            ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                            : 'border-white/15 text-slate-400'
                        }`}
                      >
                        {hud.voiceEnabled ? (
                          <Volume2 className="w-3 h-3" />
                        ) : (
                          <VolumeX className="w-3 h-3" />
                        )}
                        <span>{hud.voiceEnabled ? 'On' : 'Off'}</span>
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-300 leading-relaxed">
                      {speechInfo.hasTamilVoice
                        ? `Tamil Voice Ready: ${speechInfo.tamilVoiceName}`
                        : 'No Tamil (ta-IN) voice found on this device. Tamil text always displays honestly without English voice substitution.'}
                    </p>
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                        <span>Sound Volume</span>
                        <span className="tabular-nums">{Math.round(hud.soundVolume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={hud.soundVolume}
                        onChange={(e) => onSetSoundVolume(parseFloat(e.target.value))}
                        className="sky-slider w-full"
                      />
                    </div>
                  </div>

                  <div
                    className="p-3 rounded-xl border border-white/12 flex items-center justify-between"
                    style={{ backgroundColor: 'rgba(8, 13, 24, 0.85)' }}
                  >
                    <span className="text-xs font-semibold text-white">Notifications</span>
                    <button
                      type="button"
                      onClick={() => onSetNotificationsEnabled(!hud.notificationsEnabled)}
                      className={`px-3 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                        hud.notificationsEnabled
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-white/15 text-slate-400'
                      }`}
                    >
                      {hud.notificationsEnabled ? 'On' : 'Off'}
                    </button>
                  </div>

                  <div
                    className="p-3 rounded-xl border border-white/12 space-y-2"
                    style={{ backgroundColor: 'rgba(8, 13, 24, 0.85)' }}
                  >
                    <div className="text-xs font-semibold text-white">Phone Theme</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['midnight', 'obsidian', 'sunrise'] as PhoneThemeId[]).map((th) => (
                        <button
                          key={th}
                          type="button"
                          onClick={() => onSetPhoneTheme(th)}
                          className={`py-1.5 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                            hud.phoneTheme === th
                              ? 'border-sky-400 bg-white/15 text-white'
                              : 'border-white/10 text-slate-400'
                          }`}
                        >
                          {THEME_WALLPAPERS[th].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {hud.police.totalFines > 0 && (
                    <button
                      type="button"
                      onClick={onPayFines}
                      className="w-full py-2 rounded-xl bg-rose-500/25 border border-rose-400/50 text-xs font-semibold text-rose-100 cursor-pointer"
                    >
                      Settle Traffic Fine ({formatInr(hud.police.totalFines)})
                    </button>
                  )}
                </div>
              )}

              {/* JOBS */}
              {currentViewApp === 'jobs' && (
                <div className="space-y-2.5 text-left">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-teal-300">
                      {ta ? 'வேலைகள் & வருமானம்' : 'Jobs & Contracts (₹)'}
                    </span>
                    <span className="tabular-nums text-slate-300">
                      Done: {hud.jobsCompleted}
                    </span>
                  </div>
                  {hud.activeJob && (
                    <div
                      className="p-2.5 rounded-xl border border-teal-400/50 space-y-1.5"
                      style={{ backgroundColor: 'rgba(10, 42, 42, 0.88)' }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-teal-200">
                          {hud.activeJob.job.title}
                        </span>
                        <span className="text-[10px] tabular-nums text-amber-300">
                          {Math.ceil(hud.activeJob.timeLeftSec)}s
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-200">
                        {hud.activeJob.stage === 'pickup' ? 'Pickup' : 'Drop-off'}:{' '}
                        {hud.activeJob.stage === 'pickup'
                          ? hud.activeJob.job.pickupName
                          : hud.activeJob.job.dropoffName}{' '}
                        · {hud.activeJob.distanceM}m
                      </div>
                      <button
                        type="button"
                        onClick={onCancelJob}
                        className="px-2.5 py-1 rounded bg-rose-500/25 border border-rose-400/50 text-[10px] text-rose-200 font-semibold cursor-pointer"
                      >
                        Cancel Job
                      </button>
                    </div>
                  )}
                  {JOBS_CATALOG.map((job) => {
                    const catColor =
                      job.category === 'legal'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : job.category === 'risky'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-rose-500/20 text-rose-300';
                    const isRunning = hud.activeJob?.job.id === job.id;
                    return (
                      <div
                        key={job.id}
                        className="p-3 rounded-xl border border-white/12 space-y-1.5"
                        style={{ backgroundColor: 'rgba(8, 13, 24, 0.88)' }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white">
                              {ta ? job.tamilTitle : job.title}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-semibold ${catColor}`}>
                                {job.category}
                              </span>
                              {job.wantedRisk > 0 && (
                                <span className="text-[9px] text-rose-300">
                                  {'★'.repeat(job.wantedRisk)} risk
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs font-bold text-amber-300 tabular-nums">
                              {formatInr(job.payInr)}
                            </div>
                            <div className="text-[9px] text-slate-400">
                              +{formatInr(job.tipBonusInr)} tip
                            </div>
                          </div>
                        </div>
                        <p className="text-[10px] text-slate-300 leading-snug">{job.description}</p>
                        <button
                          type="button"
                          disabled={isRunning}
                          onClick={() => {
                            onStartJob(job.id);
                            onClose();
                          }}
                          className={`w-full py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            isRunning
                              ? 'bg-white/10 text-slate-400 cursor-default'
                              : 'bg-teal-500 text-slate-950'
                          }`}
                        >
                          {isRunning ? 'Active on GPS' : 'Accept & Set GPS'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* COMPANION (PG-13 tasteful consenting-adult social & date system) */}
              {currentViewApp === 'companion' && (
                <div className="space-y-2.5 text-left">
                  <div className="text-[10px] text-slate-300 leading-snug">
                    Invite an adult companion to ride along, exchange gifts, and cruise to temples,
                    beaches, cafés, or hotels (PG-13).
                  </div>
                  {COMPANION_DEFS.map((c) => {
                    const score = hud.friendships[c.id] ?? 0;
                    const tier = getRelationshipTier(score);
                    const riding = hud.activeCompanionId === c.id;
                    return (
                      <div
                        key={c.id}
                        className="p-3 rounded-xl border border-white/12 space-y-2"
                        style={{ backgroundColor: 'rgba(14, 12, 26, 0.88)' }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-white">
                              {ta ? c.tamilName : c.name}
                            </div>
                            <div className="text-[9px] text-slate-400">
                              {c.roleLabel} · {c.district}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 text-[9px] font-semibold shrink-0">
                            {tier} · {score}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-rose-400"
                            style={{ width: `${Math.min(100, Math.max(4, score))}%` }}
                          />
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSetCompanion(riding ? null : c.id)}
                            className={`flex-1 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
                              riding
                                ? 'bg-white/15 text-white border border-white/25'
                                : 'bg-rose-500 text-white'
                            }`}
                          >
                            {riding ? 'Drop Off' : 'Ride Along'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartCall(c.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-semibold cursor-pointer"
                          >
                            Call
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {hud.activeCompanionId && (
                    <div
                      className="p-3 rounded-xl border border-rose-400/35 space-y-2"
                      style={{ backgroundColor: 'rgba(34, 14, 24, 0.85)' }}
                    >
                      <div className="text-[10px] font-semibold text-rose-200">
                        Send Gift from Bag
                      </div>
                      {hud.inventory.length === 0 ? (
                        <div className="text-[10px] text-slate-300">
                          Bag empty — buy gifts in the Shopping app!
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {hud.inventory.map((it) => (
                            <button
                              key={it.id}
                              type="button"
                              onClick={() => onGiveCompanionGift(it.id)}
                              className="px-2 py-1 rounded-lg bg-rose-500/25 border border-rose-300/40 text-[10px] text-rose-100 font-medium cursor-pointer"
                            >
                              {it.name} (×{it.qty})
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="text-[10px] font-semibold text-amber-200 pt-1">
                        Set GPS Outing
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {([
                          ['spice', 'Spice Darbar'],
                          ['marina_grand', 'Marina Grand'],
                          ['srirangam', 'Srirangam'],
                          ['beach', 'Marina Beach'],
                        ] as const).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              onInviteCompanionDate(key);
                              onClose();
                            }}
                            className="py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-white cursor-pointer"
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* LIVE NEWS FEED APP */}
              {currentViewApp === 'news' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-amber-200 px-1">
                    {ta ? 'நேரலை செய்திகள்' : 'AMPERE Live City Feed'}
                  </div>
                  {hud.activeNews.length === 0 ? (
                    <div className="text-[10px] text-slate-300 px-1">No breaking news right now.</div>
                  ) : (
                    hud.activeNews.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-xl border border-white/10 space-y-1"
                        style={{ backgroundColor: 'rgba(10, 18, 30, 0.85)' }}
                      >
                        <div className="flex items-center justify-between text-[9px] uppercase tracking-wider text-orange-300 font-semibold">
                          <span>{item.category}</span>
                          <span className="text-slate-400">Live</span>
                        </div>
                        <div className="text-[11px] text-slate-100 leading-snug">
                          {ta ? item.titleTa : item.titleEn}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* GARAGE / 4-CAR SHOWROOM SWITCHER */}
              {currentViewApp === 'garage' && (
                <div className="space-y-2.5 text-left">
                  <div className="flex items-center justify-between">
                    <div className="text-[11px] font-bold text-cyan-200">
                      {ta ? 'கார் தேர்வு & உடனடி மாற்றம்' : 'Select Car · Instant Road Spawn'}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenGarage();
                      }}
                      className="px-2 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-[10px] font-semibold text-cyan-200 cursor-pointer"
                    >
                      3D Garage
                    </button>
                  </div>

                  {hud.ownedVehicles.map((v) => {
                    const active = v.id === hud.activeVehicle.id;
                    const isTesla = v.id === 'tesla_cyber';
                    return (
                      <div
                        key={v.id}
                        className={`p-3 rounded-xl border space-y-2 ${
                          active
                            ? 'border-cyan-400 bg-cyan-950/50'
                            : 'border-white/12 bg-slate-950/75'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">
                              {v.brand}
                            </div>
                            <div className="text-xs font-bold text-white truncate">{v.name}</div>
                            <div className="text-[10px] text-amber-300 font-semibold tabular-nums">
                              {formatInr(v.priceInr)}
                            </div>
                          </div>
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded shrink-0 tabular-nums"
                            style={{
                              backgroundColor: `${v.hoverColorHex}22`,
                              color: v.hoverColorHex,
                            }}
                          >
                            {v.topSpeedKmh} km/h
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 text-[9px] text-slate-300">
                          <div>
                            <div className="flex justify-between mb-0.5">
                              <span>SPD</span>
                              <span>{v.topSpeedKmh}</span>
                            </div>
                            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, Math.round((v.topSpeedKmh / 360) * 100))}%`,
                                  backgroundColor: v.hoverColorHex,
                                }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between mb-0.5">
                              <span>ACC</span>
                              <span>{v.accelRating}</span>
                            </div>
                            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-amber-400"
                                style={{ width: `${v.accelRating}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between mb-0.5">
                              <span>HDL</span>
                              <span>{v.handlingRating}</span>
                            </div>
                            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-emerald-400"
                                style={{ width: `${v.handlingRating}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        {isTesla && (
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onSetTeslaVariant('cybertruck');
                                if (!active) onSwitchVehicle(v.id);
                              }}
                              className={`py-1 rounded-lg text-[10px] font-semibold border cursor-pointer ${
                                hud.teslaVariant === 'cybertruck'
                                  ? 'border-sky-400 bg-sky-500/25 text-white'
                                  : 'border-white/15 text-slate-300'
                              }`}
                            >
                              Cybertruck
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onSetTeslaVariant('roadster');
                                if (!active) onSwitchVehicle(v.id);
                              }}
                              className={`py-1 rounded-lg text-[10px] font-semibold border cursor-pointer ${
                                hud.teslaVariant === 'roadster'
                                  ? 'border-sky-400 bg-sky-500/25 text-white'
                                  : 'border-white/15 text-slate-300'
                              }`}
                            >
                              Roadster
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => onSwitchVehicle(v.id)}
                          className={`w-full py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                            active
                              ? 'bg-cyan-500/25 border border-cyan-400 text-cyan-200'
                              : 'bg-cyan-400 text-slate-950'
                          }`}
                        >
                          {active ? 'Active on Road' : 'Spawn on Road'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* UPI BANK & ROADSIDE ASSISTANCE APP */}
              {currentViewApp === 'bank' && (
                <div className="space-y-2.5">
                  <div
                    className="p-3 rounded-xl border border-emerald-400/35 space-y-1"
                    style={{ backgroundColor: 'rgba(8, 28, 22, 0.88)' }}
                  >
                    <div className="text-[10px] text-emerald-300 font-medium">Wallet / UPI Balance</div>
                    <div className="text-lg font-bold text-white tabular-nums">{formatInr(hud.credits)}</div>
                    <div className="text-[9px] text-slate-300">
                      Reputation: <span className={hud.reputation >= 0 ? 'text-emerald-300' : 'text-rose-300'}>{hud.reputation >= 0 ? `+${hud.reputation}` : hud.reputation}</span> · Health: {hud.playerHealth}%
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-semibold text-amber-200 px-0.5">
                      24×7 Roadside Assistance
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      <button
                        type="button"
                        onClick={onCallTowTruck}
                        className="py-2 px-3 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-100 text-[10px] font-semibold text-left cursor-pointer hover:bg-amber-500/30"
                      >
                        Call Tow Truck &amp; Full Repair (₹400–₹1,500)
                      </button>
                      <button
                        type="button"
                        onClick={onDeliverEmergencyFuel}
                        className="py-2 px-3 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-100 text-[10px] font-semibold text-left cursor-pointer hover:bg-sky-500/30"
                      >
                        Order Emergency Fuel (+45L · ₹350)
                      </button>
                      <button
                        type="button"
                        onClick={onRepairFlatTire}
                        className="py-2 px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-100 text-[10px] font-semibold text-left cursor-pointer hover:bg-emerald-500/30"
                      >
                        {hud.flatTire ? 'Fix Punctured Tire (₹120)' : 'Tires Healthy (₹120 on puncture)'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-semibold text-slate-200 px-0.5">
                      Recent UPI Transactions
                    </div>
                    {hud.transactionLog.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-white/10 text-[10px]"
                        style={{ backgroundColor: 'rgba(10, 16, 26, 0.78)' }}
                      >
                        <div className="min-w-0">
                          <div className="text-slate-100 truncate">{tx.label}</div>
                          <div className="text-[9px] text-slate-400 uppercase">{tx.category}</div>
                        </div>
                        <span className={`font-semibold tabular-nums shrink-0 ml-2 ${tx.amountInr >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                          {tx.amountInr >= 0 ? `+${formatInr(tx.amountInr)}` : formatInr(tx.amountInr)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
