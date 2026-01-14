import { useState } from 'react';
import { excelService } from '../services/ExcelService';
import { Loader2, FileSpreadsheet } from 'lucide-react';

interface WelcomeScreenProps {
    onComplete: () => void;
}

export const WelcomeScreen = ({ onComplete }: WelcomeScreenProps) => {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleCreateFile = async () => {
        setLoading(true);
        setError(null);
        try {
            await excelService.createNewFile();
            onComplete();
        } catch (e: any) {
            console.error(e);
            setError('ファイルの作成に失敗しました: ' + (e.message || 'Unknown error'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="container" style={{
            height: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center'
        }}>
            <div style={{ marginBottom: '2rem' }}>
                <div style={{
                    width: '80px',
                    height: '80px',
                    borderRadius: '24px',
                    background: 'linear-gradient(135deg, var(--color-accent) 0%, var(--color-accent-hover) 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 1.5rem',
                    boxShadow: '0 10px 25px -5px rgba(59, 130, 246, 0.5)'
                }}>
                    <FileSpreadsheet size={40} color="white" />
                </div>
                <h1 style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '0.5rem' }}>BudgetBook</h1>
                <p style={{ color: 'var(--color-text-secondary)' }}>
                    あなたのiPhoneの中に、<br />
                    あなただけの家計簿を作りましょう。
                </p>
            </div>

            <div style={{ width: '100%', maxWidth: '300px' }}>
                <button
                    className="btn btn-primary"
                    style={{ width: '100%', padding: '1rem', fontSize: '1.1rem' }}
                    onClick={handleCreateFile}
                    disabled={loading}
                >
                    {loading ? <Loader2 className="animate-spin" /> : '家計簿ファイルを作成'}
                </button>
                {error && (
                    <p style={{ color: 'var(--color-danger)', marginTop: '1rem', fontSize: '0.9rem' }}>
                        {error}
                    </p>
                )}
            </div>

            <p style={{
                marginTop: '3rem',
                fontSize: '0.8rem',
                color: 'var(--color-text-secondary)',
                opacity: 0.7
            }}>
                データは端末内にExcelファイル(.xlsx)として保存されます。<br />
                外部サーバーには送信されません。
            </p>
        </div>
    );
};
