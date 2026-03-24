"use client";

import Link, { type LinkProps } from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./button.module.css";

type ButtonVariant = "primary" | "secondary" | "tertiary";
type ButtonSize = "sm" | "md" | "lg";

type SharedProps = {
  children: ReactNode;
  className?: string;
  fullWidth?: boolean;
  iconOnly?: boolean;
  isLoading?: boolean;
  size?: ButtonSize;
  variant?: ButtonVariant;
};

type ButtonProps = SharedProps & ButtonHTMLAttributes<HTMLButtonElement>;

type ButtonLinkProps = SharedProps &
  LinkProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> & {
    disabled?: boolean;
  };

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function LoadingSpinner({ size }: { size: ButtonSize }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cx(
        styles.spinner,
        size === "sm" && styles.spinnerSm,
        size === "md" && styles.spinnerMd,
        size === "lg" && styles.spinnerLg
      )}
    >
      <circle
        cx="16"
        cy="16"
        r="10"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeDasharray="48"
        strokeDashoffset="12"
        strokeLinecap="round"
      />
    </svg>
  );
}

function getButtonClassName({
  className,
  disabled,
  fullWidth,
  iconOnly,
  size = "lg",
  variant = "primary"
}: {
  className?: string;
  disabled?: boolean;
  fullWidth?: boolean;
  iconOnly?: boolean;
  size?: ButtonSize;
  variant?: ButtonVariant;
}) {
  return cx(
    styles.button,
    variant === "primary" && styles.primary,
    variant === "secondary" && styles.secondary,
    variant === "tertiary" && styles.tertiary,
    size === "sm" && styles.sizeSm,
    size === "md" && styles.sizeMd,
    size === "lg" && styles.sizeLg,
    iconOnly && styles.iconOnly,
    fullWidth && styles.fullWidth,
    disabled && styles.isDisabled,
    className
  );
}

export function Button({
  children,
  className,
  disabled,
  fullWidth = false,
  iconOnly = false,
  isLoading = false,
  size = "lg",
  type = "button",
  variant = "primary",
  ...props
}: ButtonProps) {
  const isDisabled = disabled || isLoading;

  return (
    <button
      {...props}
      type={type}
      disabled={isDisabled}
      className={getButtonClassName({
        className,
        disabled: isDisabled,
        fullWidth,
        iconOnly,
        size,
        variant
      })}
    >
      <span className={cx(styles.content, isLoading && styles.contentLoading)}>
        {children}
      </span>
      {isLoading ? <LoadingSpinner size={size} /> : null}
    </button>
  );
}

export function ButtonLink({
  children,
  className,
  disabled = false,
  fullWidth = false,
  iconOnly = false,
  isLoading = false,
  size = "lg",
  variant = "primary",
  ...props
}: ButtonLinkProps) {
  const isDisabled = disabled || isLoading;

  return (
    <Link
      {...props}
      aria-disabled={isDisabled || undefined}
      tabIndex={isDisabled ? -1 : props.tabIndex}
      className={getButtonClassName({
        className,
        disabled: isDisabled,
        fullWidth,
        iconOnly,
        size,
        variant
      })}
      onClick={(event) => {
        if (isDisabled) {
          event.preventDefault();
          return;
        }

        props.onClick?.(event);
      }}
    >
      <span className={cx(styles.content, isLoading && styles.contentLoading)}>
        {children}
      </span>
      {isLoading ? <LoadingSpinner size={size} /> : null}
    </Link>
  );
}
