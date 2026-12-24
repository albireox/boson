/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2023-01-14
 *  @Filename: MenuOption.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { FormControl, type SelectChangeEvent } from '@mui/material';
import Grid from '@mui/material/Grid';
import { BosonMenuItem, BosonSelect } from 'renderer/Components';
import { useStore } from 'renderer/hooks';
import { TypographyDescription, TypographyTitle } from './TypographyTitle';

interface MenuOptionProps {
  title: string;
  option: string;
  values: string[] | number[];
  labels?: string[];
  isNumber?: boolean;
  description?: string;
}

export default function MenuOption(props: MenuOptionProps) {
  const {
    title,
    option,
    values,
    isNumber = false,
    labels,
    description,
  } = props;

  const [currentValue, setValue] = useStore<string | number>(option);

  const handleChange = (e: SelectChangeEvent<unknown>) => {
    const newValue = String(e.target.value);
    setValue(isNumber ? parseInt(newValue, 10) : newValue);
  };

  return (
    <Grid
      container
      sx={{
        pt: 1,
        minHeight: 50,
        alignContent: 'center',
      }}
    >
      <Grid size={9}>
        <TypographyTitle>{title}</TypographyTitle>
        <TypographyDescription>{description}</TypographyDescription>
      </Grid>
      <Grid
        size={3}
        sx={{
          alignItems: 'flex-end',
          textAlign: 'right',
          alignSelf: 'center',
          pl: 1,
        }}
      >
        <FormControl>
          <BosonSelect value={currentValue} onChange={handleChange}>
            {values.map((value, idx) => (
              <BosonMenuItem
                value={value}
                key={value.toString()}
                fontVariant='body1'
                textAlign='right'
              >
                {labels ? labels[idx] : value.toString()}
              </BosonMenuItem>
            ))}
          </BosonSelect>
        </FormControl>
      </Grid>
    </Grid>
  );
}
