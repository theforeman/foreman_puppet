import React from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { IntlProvider } from 'react-intl';
import { useDispatch, useSelector } from 'react-redux';
import { flushPatternflyTimers } from 'foremanReact/common/rtlTestHelpers';

import BulkChangePuppetEnvironmentModal from '../BulkChangePuppetEnvironmentModal';
import { fetchEnvironments, bulkChangePuppetEnvironment } from '../actions';
import {
  selectAPIResponse,
  selectAPIStatus,
} from 'foremanReact/redux/API/APISelectors';

jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useDispatch: jest.fn(),
  useSelector: jest.fn(),
}));

jest.mock('foremanReact/Root/Context/ForemanContext', () => ({
  useForemanOrganization: jest.fn(() => ({ id: 23 })),
}));

jest.mock('foremanReact/redux/API/APISelectors', () => ({
  selectAPIResponse: jest.fn(),
  selectAPIStatus: jest.fn(),
}));

jest.mock('../actions', () => ({
  fetchEnvironments: jest.fn(() => ({ type: 'FETCH_ENVIRONMENTS' })),
  bulkChangePuppetEnvironment: jest.fn(() => ({
    type: 'BULK_CHANGE_PUPPET_ENVIRONMENT',
  })),
  PUPPET_ENVIRONMENTS_KEY: 'PUPPET_ENVIRONMENTS_KEY',
  BULK_CHANGE_PUPPET_ENVIRONMENT_KEY: 'BULK_CHANGE_PUPPET_ENVIRONMENT',
  INHERIT_ENVIRONMENT: 'inherit',
}));

const INPUT_LABEL = 'Select an Environment';
const TOGGLE_LABEL = 'Environment toggle';

describe('BulkChangePuppetEnvironmentModal', () => {
  const dispatch = jest.fn();
  const fetchBulkParams = jest.fn(
    () => 'organization = "Default Organization"'
  );
  const environmentsResponse = {
    results: [{ id: 1, name: 'production' }],
  };

  const renderComponent = () =>
    render(
      <IntlProvider locale="en">
        <BulkChangePuppetEnvironmentModal
          isOpen
          closeModal={jest.fn()}
          fetchBulkParams={fetchBulkParams}
          selectedCount={2}
          selectAllHostsMode={false}
        />
      </IntlProvider>
    );

  const openMenu = async () => {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: TOGGLE_LABEL }));
    });
    await flushPatternflyTimers();
  };

  beforeEach(() => {
    jest.clearAllMocks();
    useDispatch.mockReturnValue(dispatch);
    selectAPIResponse.mockReturnValue(environmentsResponse);
    selectAPIStatus.mockReturnValue('RESOLVED');
    useSelector.mockImplementation(selector => selector({}));
  });

  it('renders the environment select', () => {
    renderComponent();

    expect(fetchEnvironments).toHaveBeenCalledWith(23);
    expect(
      screen.getAllByText('Change Puppet Environment')[0]
    ).toBeInTheDocument();
    expect(screen.getByLabelText(INPUT_LABEL)).toHaveAttribute(
      'placeholder',
      INPUT_LABEL
    );
    expect(
      screen.getByText(/Changing the Puppet environment will affect/)
    ).toBeInTheDocument();
  });

  it('lists the inherit option and environments when opened', async () => {
    renderComponent();
    await openMenu();

    const options = screen.getAllByRole('option');
    expect(options.map(option => option.textContent)).toEqual([
      '*Inherit from host group*',
      'production',
    ]);
  });

  it('filters environments by typed text', async () => {
    renderComponent();

    await act(async () => {
      fireEvent.change(screen.getByLabelText(INPUT_LABEL), {
        target: { value: 'prod' },
      });
    });
    await flushPatternflyTimers();

    expect(
      screen.getAllByRole('option').map(option => option.textContent)
    ).toEqual(['production']);
  });

  it('submits organization scope with the bulk change request', async () => {
    renderComponent();
    await openMenu();

    await act(async () => {
      fireEvent.click(screen.getByRole('option', { name: 'production' }));
    });
    await flushPatternflyTimers();
    expect(screen.getByLabelText(INPUT_LABEL)).toHaveValue('production');

    fireEvent.click(
      screen.getByRole('button', { name: 'Change Puppet Environment' })
    );

    expect(bulkChangePuppetEnvironment).toHaveBeenCalledWith(
      {
        included: {
          search: 'organization = "Default Organization"',
        },
        environment_id: '1',
        organization_id: 23,
      },
      expect.any(Function),
      expect.any(Function)
    );
  });
});
