import React from 'react';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { openBulkModal } from 'foremanReact/common/BulkModalStateHelper';
import { ForemanActionsBarContext } from 'foremanReact/components/HostDetails/ActionsBar';
import {
  flushPatternflyTimers,
  rtlHelpers,
} from 'foremanReact/common/rtlTestHelpers';
import { APIActions } from 'foremanReact/redux/API';
import API from 'foremanReact/redux/API/API';

import BulkChangePuppetCAProxyScene from '../index';
import { BULK_CHANGE_PUPPET_CA_PROXY_KEY } from '../../BulkChangeProxyCommon/actions';

jest.mock('foremanReact/redux/API', () => {
  const actual = jest.requireActual('foremanReact/redux/API');

  return {
    ...actual,
    APIActions: {
      ...actual.APIActions,
      put: jest.fn(params => ({ type: 'MOCK_API_PUT', payload: params })),
    },
  };
});

jest.mock('foremanReact/redux/API/APISelectors', () =>
  jest.requireActual('foremanReact/redux/API/APISelectors')
);

const { renderWithStoreAndI18n } = rtlHelpers;

const MODAL_ID = 'bulk-change-puppet-ca-proxy';

const fetchBulkParams = jest.fn(() => 'id ^ (1,2)');
const refreshTableData = jest.fn();

const defaultContextValue = {
  selectAllHostsMode: false,
  selectedCount: 2,
  selectedResults: [1, 2],
  fetchBulkParams,
  refreshTableData,
};

const smartProxiesResponse = {
  data: {
    results: [{ id: 1, name: 'ca-proxy1.example.com' }],
  },
};

const renderScene = ({ contextValue = defaultContextValue } = {}) =>
  renderWithStoreAndI18n(
    <ForemanActionsBarContext.Provider value={contextValue}>
      <BulkChangePuppetCAProxyScene />
    </ForemanActionsBarContext.Provider>
  );

const selectPuppetCAProxy = async () => {
  await userEvent.click(
    await screen.findByRole('button', { name: 'Select a Puppet CA Proxy' })
  );
  await userEvent.click(
    screen.getByRole('option', {
      name: 'ca-proxy1.example.com',
      hidden: true,
    })
  );
  await flushPatternflyTimers();
};

const setModalOpen = async isOpen => {
  await act(async () => {
    openBulkModal(MODAL_ID, isOpen);
  });
};

describe('BulkChangePuppetCAProxyScene', () => {
  beforeEach(async () => {
    await setModalOpen(false);
    API.get.mockImplementation(() => Promise.resolve(smartProxiesResponse));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('does not show the modal when bulk modal state is closed', async () => {
    renderScene();

    expect(
      screen.queryByRole('dialog', { name: 'Change Puppet CA Proxy' })
    ).not.toBeInTheDocument();
  });

  it('opens the modal with Puppet CA Proxy content when bulk modal is open', async () => {
    await setModalOpen(true);
    renderScene();

    expect(
      await screen.findByRole('dialog', { name: 'Change Puppet CA Proxy' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Changing the Puppet CA proxy will affect/)
    ).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Select a Puppet CA Proxy' })
    ).toBeInTheDocument();
    expect(screen.queryByText('Select a Puppet Proxy')).not.toBeInTheDocument();
    expect(screen.queryByText('Change Puppet Proxy')).not.toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Change Puppet CA Proxy' })
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('shows the all-hosts warning when select all hosts mode is enabled', async () => {
    await setModalOpen(true);
    renderScene({
      contextValue: { ...defaultContextValue, selectAllHostsMode: true },
    });

    await screen.findByRole('dialog', { name: 'Change Puppet CA Proxy' });
    expect(screen.getByText('All')).toBeInTheDocument();
    await flushPatternflyTimers();
  });

  it('closes the modal when Cancel is clicked', async () => {
    await setModalOpen(true);
    renderScene();

    await screen.findByRole('dialog', { name: 'Change Puppet CA Proxy' });
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Change Puppet CA Proxy' })
      ).not.toBeInTheDocument();
    });
  });

  it('submits puppet CA proxy change request when confirm is clicked', async () => {
    await setModalOpen(true);
    renderScene();

    await screen.findByRole('dialog', { name: 'Change Puppet CA Proxy' });
    await selectPuppetCAProxy();
    await userEvent.click(
      screen.getByRole('button', { name: 'Change Puppet CA Proxy' })
    );
    await flushPatternflyTimers();

    expect(fetchBulkParams).toHaveBeenCalledTimes(1);
    expect(APIActions.put).toHaveBeenCalledWith(
      expect.objectContaining({
        key: BULK_CHANGE_PUPPET_CA_PROXY_KEY,
        params: {
          included: {
            search: 'id ^ (1,2)',
          },
          proxy_id: '1',
          ca_proxy: true,
        },
      })
    );
  });

  it('refreshes table data after successful change', async () => {
    await setModalOpen(true);
    renderScene();

    await screen.findByRole('dialog', { name: 'Change Puppet CA Proxy' });
    await selectPuppetCAProxy();
    await userEvent.click(
      screen.getByRole('button', { name: 'Change Puppet CA Proxy' })
    );

    const { handleSuccess } = APIActions.put.mock.calls[0][0];

    act(() => {
      handleSuccess({ data: { message: 'Change started' } });
    });

    expect(refreshTableData).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Change Puppet CA Proxy' })
      ).not.toBeInTheDocument();
    });
  });
});
