"""Validate shipped blueprints with HA's schemas; run armed actions with inert entities."""
import asyncio
from pathlib import Path
from tempfile import TemporaryDirectory
from homeassistant.core import HomeAssistant, Context
from homeassistant.components.automation.config import AUTOMATION_BLUEPRINT_SCHEMA, PLATFORM_SCHEMA
from homeassistant.components.blueprint.models import Blueprint, BlueprintInputs
from homeassistant.helpers.script import Script

from homeassistant.util import yaml

async def main():

    with TemporaryDirectory() as config_dir:
        hass = HomeAssistant(config_dir)
        tv, armed = 'media_player.fixture_tv', 'input_boolean.fixture_armed'
        selections = []
        async def toggle(call):
            hass.states.async_set(armed, 'on' if call.service == 'turn_on' else 'off')
        async def select(call):
            selections.append(dict(call.data))
        for service in ('turn_on', 'turn_off'):
            hass.services.async_register('input_boolean', service, toggle)
        hass.services.async_register('media_player', 'select_source', select)
        expanded = {}
        for file in Path('blueprints').glob('*.yaml'):
            blueprint = Blueprint(yaml.load_yaml_dict(file), expected_domain='automation', schema=AUTOMATION_BLUEPRINT_SCHEMA)
            supplied = {'tv': tv, 'armed': armed, 'settle_seconds': 0.01, 'minimum_off_seconds': 0.02}
            # Original blueprint may use different required input names.
            for name in blueprint.inputs:
                if 'default' not in (blueprint.inputs[name] or {}) and name not in supplied:
                    raise AssertionError('Supply fictional input for ' + name)
            supplied = {k:v for k,v in supplied.items() if k in blueprint.inputs}
            inputs = BlueprintInputs(blueprint, {'use_blueprint': {'input': supplied}})
            inputs.validate()
            expanded[file.name] = PLATFORM_SCHEMA(inputs.async_substitute())
            print('Schema valid:', file.name)
        config = expanded['home-on-startup-armed.yaml']
        variables = {'tv_entity': tv, 'armed_entity': armed, 'source_name': 'Home', 'excluded_id': 'com.mbs.cameraoverlay', 'trigger': {'id': 'state'}}
        script = Script(hass, config['actions'], 'inert startup fixture', 'automation', script_mode='restart')
        def state(value, source='YouTube', app='youtube'):
            hass.states.async_set(tv, value, {'source': source, 'source_list': ['Home', 'YouTube'], 'app_id': app})
        # Sustained standby arms; a very short unavailable/off transition retains that authorization.
        hass.states.async_set(armed, 'off'); state('unavailable')
        await script.async_run(variables, Context())
        assert hass.states.is_state(armed, 'on')
        state('off')
        pending = asyncio.create_task(script.async_run(variables, Context()))
        await asyncio.sleep(0.001)
        state('on')
        await script.async_run(variables, Context())
        try:
            await pending
        except asyncio.CancelledError:
            pass  # Restart mode correctly cancels the previous standby wait.
        assert len(selections) == 1 and hass.states.is_state(armed, 'off')
        selections.clear()
        # Unarmed on reports must never interrupt viewing.
        hass.states.async_set(armed, 'off'); state('on')
        await script.async_run(variables, Context())
        assert not selections
        # Already-home state consumes authorization without a redundant launch.
        hass.states.async_set(armed, 'on'); state('on', 'Home', 'com.mbs.communityhome')
        await script.async_run(variables, Context())
        assert not selections and hass.states.is_state(armed, 'off')
        # An authorized wake requests Home once.
        hass.states.async_set(armed, 'on'); state('on')
        await script.async_run(variables, Context())
        assert len(selections) == 1 and selections[0]['source'] == 'Home'
        await script.async_run(variables, Context())
        assert len(selections) == 1
        # A stale authorization at HA restart must not interrupt playback.
        hass.states.async_set(armed, 'on')
        await script.async_run(dict(variables, trigger={'id': 'restart'}), Context())
        assert len(selections) == 1 and hass.states.is_state(armed, 'off')
        # Protected overlay is not displaced.
        hass.states.async_set(armed, 'on'); state('on', 'Camera', 'com.mbs.cameraoverlay')
        await script.async_run(variables, Context())
        assert len(selections) == 1
        await hass.async_stop()
        print('Inert startup action cases passed; no physical HA/TV connection.')

asyncio.run(main())
