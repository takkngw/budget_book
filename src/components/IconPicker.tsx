import { X } from 'lucide-react';

interface IconPickerProps {
    currentIcon: string;
    onSelect: (iconName: string) => void;
    onClose: () => void;
}

// Curated list of material symbols relevant for budget app
const ICON_LIST = [
    // Money & Finance
    'payments', 'savings', 'attach_money', 'money_off', 'account_balance', 'account_balance_wallet', 'credit_card', 'receipt_long',
    // Food & Drink
    'restaurant', 'lunch_dining', 'local_cafe', 'local_bar', 'fastfood', 'bakery_dining', 'liquor',
    // Shopping
    'shopping_bag', 'shopping_cart', 'store', 'checkroom', 'watch', 'diamond', 'chair',
    // Transport
    'train', 'directions_car', 'local_gas_station', 'tram', 'flight', 'pedal_bike', 'directions_bus', 'local_taxi', 'local_parking',
    // Housing & Utilities
    'home', 'apartment', 'hotel', 'construction', 'wifi', 'bolt', 'water_drop', 'propane', 'cleaning_services',
    // Health & Wellness
    'medical_services', 'healing', 'medication', 'spa', 'fitness_center', 'self_improvement',
    // Education & Work
    'school', 'menu_book', 'work', 'computer', 'science', 'business_center',
    // Entertainment & Hobbies
    'sports_esports', 'movie', 'headset', 'palette', 'camera_alt', 'music_note', 'piano', 'sports_soccer', 'golf_course',
    // Social & Family
    'groups', 'celebration', 'redeem', 'pets', 'child_care', 'elderly', 'favorite',
    // Others
    'more_horiz', 'star', 'event', 'flag', 'notifications', 'lock', 'search', 'settings'
];

export const IconPicker = ({ currentIcon, onSelect, onClose }: IconPickerProps) => {
    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
        }}>
            <div style={{
                backgroundColor: 'var(--color-bg-card)',
                borderRadius: 'var(--radius-lg)',
                width: '100%',
                maxWidth: '400px',
                height: '80vh',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: 'var(--shadow-lg)'
            }}>
                <div style={{
                    padding: '1rem',
                    borderBottom: '1px solid var(--color-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                }}>
                    <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '600' }}>アイコンを選択</h3>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.5rem' }}>
                        <X size={24} color="var(--color-text-secondary)" />
                    </button>
                </div>

                <div style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '1rem',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(5, 1fr)',
                    gap: '1rem'
                }}>
                    {ICON_LIST.map(icon => (
                        <button
                            key={icon}
                            onClick={() => onSelect(icon)}
                            style={{
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '0.25rem',
                                padding: '0.5rem',
                                borderRadius: 'var(--radius-md)',
                                backgroundColor: currentIcon === icon ? 'var(--color-bg-secondary)' : 'transparent'
                            }}
                        >
                            <span className="material-symbols-rounded" style={{ fontSize: '32px', color: currentIcon === icon ? 'var(--color-accent)' : 'var(--color-text-primary)' }}>
                                {icon}
                            </span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};
