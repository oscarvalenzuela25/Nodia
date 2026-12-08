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
