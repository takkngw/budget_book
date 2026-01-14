import { useState, useCallback } from 'react';
import { Delete, Check } from 'lucide-react';
import { HapticService } from '../services/HapticService';

interface CalculatorKeyboardProps {
    value: string;
    onChange: (value: string) => void;
    onDone?: () => void;
}

// キーレイアウト定義
const KEYS = [
    ['C', '÷', '×', 'DEL'],
    ['7', '8', '9', '−'],
    ['4', '5', '6', '+'],
    ['1', '2', '3', '%'],
    ['00', '0', '.', '='],
];

// 演算子かどうかを判定
const isOperator = (char: string) => ['+', '−', '×', '÷'].includes(char);

// 数式を安全に評価する関数
const evaluateExpression = (expr: string): number | null => {
    try {
        // 空の場合は0を返す
        if (!expr || expr.trim() === '') return 0;

        // 演算子を JavaScript の演算子に変換
        let jsExpr = expr
            .replace(/×/g, '*')
            .replace(/÷/g, '/')
            .replace(/−/g, '-');

        // %の処理（演算子によって挙動を変える）
        // 例: "1000+10%" → "1000+1000*10/100" = 1000+100 = 1100
        // 例: "1000*10%" → "1000*10/100" = 100
        // 例: "1000-10%" → "1000-1000*10/100" = 900
        jsExpr = jsExpr.replace(/(\d+\.?\d*)([+\-])(\d+\.?\d*)%/g, (_, base, op, percent) => {
            const baseNum = parseFloat(base);
            const percentNum = parseFloat(percent);
            const percentValue = baseNum * percentNum / 100;
            return `${base}${op}${percentValue}`;
        });

        // 単純な×や÷の場合（例: 1000*10%）
        jsExpr = jsExpr.replace(/(\d+\.?\d*)[*\/](\d+\.?\d*)%/g, (_, left, percent) => {
            const leftNum = parseFloat(left);
            const percentNum = parseFloat(percent);
            return String(leftNum * percentNum / 100);
        });

        // 残っている%を処理（単独の場合）
        jsExpr = jsExpr.replace(/(\d+\.?\d*)%/g, (_, num) => {
            return String(parseFloat(num) / 100);
        });

        // 数式の最後が演算子で終わっていたら除去
        jsExpr = jsExpr.replace(/[+\-*/]$/, '');

        // 空になった場合
        if (!jsExpr || jsExpr.trim() === '') return 0;

        // Function を使って安全に評価（直接 eval は避ける）
        // 数字と演算子のみ許可
        if (!/^[\d+\-*/.() ]+$/.test(jsExpr)) {
            return null;
        }

        const result = new Function(`return ${jsExpr}`)();

        // 無限大やNaNのチェック
        if (!isFinite(result) || isNaN(result)) {
            return null;
        }

        return result;
    } catch {
        return null;
    }
};

export const CalculatorKeyboard = ({ value, onChange, onDone }: CalculatorKeyboardProps) => {
    // 計算済みかどうか（=が押された後）
    const [justCalculated, setJustCalculated] = useState(false);

    const handleKeyPress = useCallback((key: string) => {
        HapticService.lightTap();

        if (key === 'C') {
            // クリア
            onChange('');
            setJustCalculated(false);
            return;
        }

        if (key === 'DEL') {
            // バックスペース
            if (value.length > 0) {
                onChange(value.slice(0, -1));
            }
            setJustCalculated(false);
            return;
        }

        if (key === '=') {
            // 計算実行
            const result = evaluateExpression(value);
            if (result !== null) {
                // 小数点以下は2桁まで、整数の場合は整数表示
                const formatted = Number.isInteger(result)
                    ? String(Math.round(result))
                    : result.toFixed(2).replace(/\.?0+$/, '');
                onChange(formatted);
                setJustCalculated(true);
            }
            return;
        }

        if (key === '%') {
            // %は数字の後に追加可能
            if (value.length > 0 && /\d$/.test(value)) {
                onChange(value + '%');
                // 自動計算
                const result = evaluateExpression(value + '%');
                if (result !== null) {
                    const formatted = Number.isInteger(result)
                        ? String(Math.round(result))
                        : result.toFixed(2).replace(/\.?0+$/, '');
                    onChange(formatted);
                    setJustCalculated(true);
                }
            }
            return;
        }

        // 演算子の処理
        if (isOperator(key)) {
            // 計算直後に演算子が押された場合、続けて計算
            setJustCalculated(false);

            // 最後が演算子の場合は置き換え
            if (value.length > 0 && isOperator(value.slice(-1))) {
                onChange(value.slice(0, -1) + key);
            } else if (value.length > 0) {
                onChange(value + key);
            }
            return;
        }

        // 数字・小数点の処理
        if (/^[\d.]$/.test(key) || key === '00') {
            // 計算直後に数字が押された場合は新しい入力を開始
            if (justCalculated) {
                onChange(key);
                setJustCalculated(false);
                return;
            }

            // 小数点の重複チェック（現在の数値部分に既に小数点がある場合は追加しない）
            if (key === '.') {
                // 最後の演算子以降の部分を取得
                const parts = value.split(/[+−×÷]/);
                const lastPart = parts[parts.length - 1] || '';
                if (lastPart.includes('.')) {
                    return; // 既に小数点があるので追加しない
                }
            }

            // 最初の入力が0で、次が0以外の数字の場合は置き換え
            if (value === '0' && key !== '.' && key !== '00') {
                onChange(key);
            } else {
                onChange(value + key);
            }
            setJustCalculated(false);
        }
    }, [value, onChange, justCalculated]);

    // キーのスタイルを取得
    const getKeyStyle = (key: string): React.CSSProperties => {
        const base: React.CSSProperties = {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: key === 'DEL' ? '1.2rem' : '1.4rem',
            fontWeight: '600',
            borderRadius: 'var(--radius-md)',
            border: 'none',
            cursor: 'pointer',
            transition: 'all 0.1s ease',
            minHeight: '52px',
        };

        if (key === 'C') {
            return {
                ...base,
                backgroundColor: 'var(--color-danger)',
                color: 'white',
            };
        }

        if (key === '=') {
            return {
                ...base,
                backgroundColor: 'var(--color-accent)',
                color: 'white',
            };
        }

        if (isOperator(key) || key === '%') {
            return {
                ...base,
                backgroundColor: 'var(--color-bg-secondary)',
                color: 'var(--color-accent)',
            };
        }

        if (key === 'DEL') {
            return {
                ...base,
                backgroundColor: 'var(--color-bg-secondary)',
                color: 'var(--color-text-secondary)',
            };
        }

        // 数字キー
        return {
            ...base,
            backgroundColor: 'var(--color-bg-card)',
            color: 'var(--color-text-primary)',
            border: '1px solid var(--color-border)',
        };
    };

    return (
        <div
            style={{
                position: 'fixed',
                bottom: 'calc(60px + env(safe-area-inset-bottom, 20px))',
                left: 0,
                right: 0,
                backgroundColor: 'var(--color-bg-primary)',
                borderTop: '1px solid var(--color-border)',
                padding: '0.75rem',
                paddingBottom: 'env(safe-area-inset-bottom, 0.75rem)',
                zIndex: 100,
            }}
            onClick={(e) => e.stopPropagation()}
        >
            {/* 完了ボタン */}
            <div style={{
                display: 'flex',
                justifyContent: 'flex-end',
                marginBottom: '0.5rem',
                maxWidth: '400px',
                margin: '0 auto 0.5rem',
            }}>
                <button
                    type="button"
                    onClick={() => {
                        HapticService.lightTap();
                        // 計算が完了していない場合は計算を実行
                        const result = evaluateExpression(value);
                        if (result !== null) {
                            const formatted = Number.isInteger(result)
                                ? String(Math.round(result))
                                : result.toFixed(2).replace(/\.?0+$/, '');
                            onChange(formatted);
                        }
                        onDone?.();
                    }}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        padding: '0.5rem 1rem',
                        backgroundColor: 'var(--color-success)',
                        color: 'white',
                        border: 'none',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '0.9rem',
                        fontWeight: '600',
                        cursor: 'pointer',
                    }}
                >
                    <Check size={18} />
                    完了
                </button>
            </div>

            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '0.5rem',
                maxWidth: '400px',
                margin: '0 auto',
            }}>
                {KEYS.flat().map((key, index) => (
                    <button
                        key={index}
                        type="button"
                        onClick={() => handleKeyPress(key)}
                        style={getKeyStyle(key)}
                    >
                        {key === 'DEL' ? <Delete size={20} /> : key}
                    </button>
                ))}
            </div>
        </div>
    );
};
