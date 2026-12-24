/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-14
 *  @Filename: typography.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Typography, TypographyProps, useTheme } from '@mui/material';

function Title({ children }: React.PropsWithChildren) {
  const theme = useTheme();
  return (
    <Typography
      variant='button'
      color={theme.palette.text.secondary}
      gutterBottom
      sx={{
        minWidth: '150px',
        fontWeight: 900,
        paddingLeft: 1,
        paddingBottom: 0.5,
        userSelect: 'none',
      }}
    >
      {children}
    </Typography>
  );
}

interface MenuItemProps extends Omit<TypographyProps, 'onClick'> {
  name: string;
  title: string;
  active: boolean;
  onClick: (name: string) => void;
}

function MenuItem(props: MenuItemProps) {
  const theme = useTheme();

  const { title, name, onClick, active } = props;
  return (
    <Typography
      variant='body1'
      color={theme.palette.text.primary}
      onClick={() => onClick(name)}
      sx={{
        minWidth: '150px',
        fontWeight: 400,
        padding: theme.spacing(0.5, 1.5),
        width: '100%',
        mb: 0.5,
        borderRadius: '2px',
        userSelect: 'none',

        backgroundColor: active
          ? theme.palette.action.disabledBackground
          : null,

        '&:hover': { backgroundColor: theme.palette.background.default },
      }}
    >
      {title}
    </Typography>
  );
}

export { Title, MenuItem };
