from copy import deepcopy
import unittest

from sdk_chat_catalog import SdkChatCatalogError, compose_sdk_chat_tools


def catalog_case():
    finish = {
        "type": "object", "additionalProperties": False, "required": ["text"],
        "properties": {"text": {"type": "string", "maxLength": 32768}},
    }
    read = {
        "type": "object", "additionalProperties": False, "required": [],
        "properties": {"limit": {"type": "integer", "maximum": 100}, "q": {"$ref": "#/$defs/Filter"}},
        "$defs": {"Filter": {"type": "object", "additionalProperties": False, "required": [],
                            "properties": {"name_cont": {"type": "string"}}}},
    }
    catalog = [
        {"name": "finish", "description": "Finish", "inputSchema": finish},
        {"name": "nodia_products_list", "description": "List products", "inputSchema": read},
    ]
    pinned_read = deepcopy(read)
    pinned_read["properties"].update({
        "toolAction": {
            "type": "string",
            "description": "Brief 2-5 word phrase in -ing form describing the specific action. "
            "Capitalize like a sentence. Some examples: 'Analyzing directory', 'Searching the web', "
            "'Checking git status', 'Running tests', 'Searching code'.",
        },
        "toolSummary": {
            "type": "string",
            "description": "Brief 2-5 word noun phrase describing the specific task. "
            "Capitalize like a sentence. Some examples: 'Directory analysis', 'Web search', "
            "'Git status check', 'Test execution', 'Code search'.",
        },
    })
    pinned_read["required"] = ["toolSummary", "toolAction"]
    del pinned_read["$defs"]["Filter"]["required"]
    request = {
        "toolConfig": {"functionCallingConfig": {"mode": "NONE"}},
        "tools": [{"functionDeclarations": [
            {"name": "finish", "description": "Finish", "parametersJsonSchema": deepcopy(finish)},
            {"name": "nodia_products_list", "description": "List products", "parametersJsonSchema": pinned_read},
        ]}],
        "contents": [{"role": "user", "parts": [{"text": "Lista Productos"}]}],
    }
    return catalog, request


def proto_catalog_case():
    catalog, request = catalog_case()
    wire = request["tools"][0]["functionDeclarations"]
    descriptions = wire[1]["parametersJsonSchema"]["properties"]
    catalog[1]["inputSchema"]["properties"]["labels"] = {
        "type": "array", "minItems": 1, "maxItems": 2, "uniqueItems": True,
        "items": {"type": "string", "minLength": 1, "maxLength": 7, "enum": ["a", "b"]},
    }
    wire[0].pop("parametersJsonSchema")
    wire[0]["parameters"] = {
        "type": "OBJECT", "required": ["text"],
        "properties": {"text": {"type": "STRING", "maxLength": 32768}},
    }
    wire[1].pop("parametersJsonSchema")
    wire[1]["parameters"] = {
        "type": "OBJECT", "required": ["toolSummary", "toolAction"],
        "properties": {
            "limit": {"type": "INTEGER", "maximum": 100}, "q": {},
            "labels": {
                "type": "ARRAY", "minItems": 1, "maxItems": 2,
                "items": {"type": "STRING", "minLength": 1, "maxLength": 7, "enum": ["a", "b"]},
            },
            "toolSummary": {**descriptions["toolSummary"], "type": "STRING"},
            "toolAction": {**descriptions["toolAction"], "type": "STRING"},
        },
    }
    return catalog, request


class SdkChatCatalogTests(unittest.TestCase):
    def test_restores_exact_catalog_and_enables_provider_functions(self):
        catalog, local_request = catalog_case()
        before = deepcopy(local_request)
        forwarded = compose_sdk_chat_tools(local_request, catalog)

        declarations = forwarded["tools"][0]["functionDeclarations"]
        self.assertEqual(declarations, [
            {"name": item["name"], "description": item["description"], "parametersJsonSchema": item["inputSchema"]}
            for item in catalog
        ])
        self.assertEqual(forwarded["toolConfig"], {"functionCallingConfig": {"mode": "AUTO"}})
        self.assertEqual(forwarded["contents"], before["contents"])
        self.assertEqual(local_request, before)
        declarations[1]["parametersJsonSchema"]["properties"].clear()
        self.assertIn("q", catalog[1]["inputSchema"]["properties"])

    def test_restores_closed_json_schema_from_pinned_proto_declarations(self):
        catalog, local_request = proto_catalog_case()
        before = deepcopy(local_request)
        forwarded = compose_sdk_chat_tools(local_request, catalog)

        self.assertEqual(forwarded["tools"][0]["functionDeclarations"], [
            {"name": item["name"], "description": item["description"], "parametersJsonSchema": item["inputSchema"]}
            for item in catalog
        ])
        self.assertEqual(forwarded["toolConfig"], {"functionCallingConfig": {"mode": "AUTO"}})
        self.assertEqual(local_request, before)

    def test_preserves_exact_preparation_metadata_in_both_sdk_serializations(self):
        metadata = {
            "$comment": "native_preparer:synthetic;catalog:fixture",
            "dependentRequired": {
                "draft_id": ["expected_draft_revision"],
                "expected_draft_revision": ["draft_id"],
            },
        }
        properties = {
            "draft_id": {"type": "string"},
            "expected_draft_revision": {"type": "integer", "minimum": 1},
        }
        for fixture, schema_key in ((catalog_case, "parametersJsonSchema"), (proto_catalog_case, "parameters")):
            with self.subTest(schema_key=schema_key):
                catalog, request = fixture()
                declaration = request["tools"][0]["functionDeclarations"][1]
                catalog[1]["name"] = declaration["name"] = "nodia_products_prepare_update"
                original = catalog[1]["inputSchema"]
                original.update(deepcopy(metadata))
                original["properties"].update(deepcopy(properties))
                local = declaration[schema_key]
                if schema_key == "parametersJsonSchema":
                    local.update(deepcopy(metadata))
                    local["properties"].update(deepcopy(properties))
                else:
                    local["properties"].update({
                        "draft_id": {"type": "STRING"},
                        "expected_draft_revision": {"type": "INTEGER", "minimum": 1},
                    })

                forwarded = compose_sdk_chat_tools(request, catalog)
                self.assertEqual(forwarded["tools"][0]["functionDeclarations"][1]["parametersJsonSchema"], original)

                for key in metadata:
                    altered = deepcopy(request)
                    tampered = altered["tools"][0]["functionDeclarations"][1][schema_key]
                    if schema_key == "parametersJsonSchema":
                        del tampered[key]
                    else:
                        tampered[key] = metadata[key]
                    with self.subTest(altered=key), self.assertRaisesRegex(SdkChatCatalogError, "sdk_catalog_mismatch"):
                        compose_sdk_chat_tools(altered, catalog)

    def test_rejects_altered_or_mixed_proto_declarations(self):
        _, json_request = catalog_case()
        catalog, request = proto_catalog_case()
        for projected in (
            {**request["tools"][0]["functionDeclarations"][1]["parameters"], "extra": True},
            {**request["tools"][0]["functionDeclarations"][1]["parameters"], "required": ["toolAction"]},
        ):
            with self.subTest(projected=projected):
                altered = deepcopy(request)
                altered["tools"][0]["functionDeclarations"][1]["parameters"] = projected
                with self.assertRaisesRegex(SdkChatCatalogError, "sdk_catalog_mismatch"):
                    compose_sdk_chat_tools(altered, catalog)

        request["tools"][0]["functionDeclarations"][1] = json_request["tools"][0]["functionDeclarations"][1]
        with self.assertRaisesRegex(SdkChatCatalogError, "sdk_catalog_mismatch"):
            compose_sdk_chat_tools(request, catalog)

    def test_rejects_unknown_declarations_or_schema_changes(self):
        def widened(schema):
            schema["$defs"]["Filter"]["additionalProperties"] = True

        def changed_constraint_type(schema):
            schema["properties"]["limit"]["maximum"] = 100.0

        def changed_reference(schema):
            schema["properties"]["q"]["$ref"] = "#/$defs/Other"

        def changed_presentation(schema):
            schema["properties"]["toolAction"]["minLength"] = 1

        for mutate in (widened, changed_constraint_type, changed_reference, changed_presentation):
            with self.subTest(change=mutate.__name__):
                catalog, request = catalog_case()
                declarations = request["tools"][0]["functionDeclarations"]
                mutate(declarations[1]["parametersJsonSchema"])
                with self.assertRaisesRegex(SdkChatCatalogError, "sdk_catalog_mismatch"):
                    compose_sdk_chat_tools(request, catalog)

        for substitute in ("finish", "unknown_tool"):
            with self.subTest(substitute=substitute):
                catalog, request = catalog_case()
                request["tools"][0]["functionDeclarations"][1]["name"] = substitute
                with self.assertRaisesRegex(SdkChatCatalogError, "sdk_catalog_mismatch"):
                    compose_sdk_chat_tools(request, catalog)

    def test_rejects_unrecognized_sdk_config_and_reserved_descriptor_field(self):
        catalog, request = catalog_case()
        request["toolConfig"]["functionCallingConfig"]["mode"] = "ANY"
        with self.assertRaisesRegex(SdkChatCatalogError, "sdk_tool_config_mismatch"):
            compose_sdk_chat_tools(request, catalog)

        catalog, request = catalog_case()
        catalog[1]["inputSchema"]["properties"]["toolSummary"] = {"type": "string"}
        with self.assertRaisesRegex(SdkChatCatalogError, "sdk_catalog_invalid"):
            compose_sdk_chat_tools(request, catalog)
