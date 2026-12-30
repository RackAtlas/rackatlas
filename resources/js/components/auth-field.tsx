import type { ComponentProps } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/** The main button of the sign-in pages. */
export const authButton = 'h-14 w-full rounded-[14px] text-base font-semibold';

/** The quiet line under a form that leads to another sign-in page. */
export const authNote = 'text-center text-[15px] text-muted-foreground';

/** A field of the sign-in pages. The label sits inside and moves up once the field is used. */
export function AuthField({
    label,
    error,
    type = 'text',
    className,
    ...props
}: ComponentProps<'input'> & { id: string; label: string; error?: string }) {
    const shared = {
        ...props,
        // The label moves by :placeholder-shown, which needs a placeholder.
        placeholder: ' ',
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error ? `${props.id}-error` : undefined,
        className: cn(
            'h-[62px] rounded-[14px] pt-7 pb-2 pl-[18px] text-base shadow-none md:text-base',
            className,
        ),
    };

    return (
        <div className="grid gap-2">
            <div className="group relative">
                <Label
                    htmlFor={props.id}
                    className="pointer-events-none absolute top-3 left-[18px] z-10 text-[13px] font-normal text-muted-foreground transition-[top,font-size] duration-150 group-has-[input:placeholder-shown:not(:focus)]:top-[19px] group-has-[input:placeholder-shown:not(:focus)]:text-base motion-reduce:transition-none"
                >
                    {label}
                </Label>
                {type === 'password' ? (
                    <PasswordInput {...shared} />
                ) : (
                    <Input type={type} {...shared} />
                )}
            </div>
            <InputError id={`${props.id}-error`} message={error} />
        </div>
    );
}

/** A result message of the sign-in pages, such as "the link was sent". */
export function AuthStatus({ children }: { children: string }) {
    return (
        <p
            role="status"
            className="rounded-[14px] bg-primary/10 px-[18px] py-3.5 text-[15px] font-medium text-[var(--l-accent)]"
        >
            {children}
        </p>
    );
}
